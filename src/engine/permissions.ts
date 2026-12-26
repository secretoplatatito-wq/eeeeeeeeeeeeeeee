/**
 * Strict capability-based permission validator and lightweight Luau lexer/parser.
 * Strips comments and string literals before security inspection so comments never cause false positives,
 * validates balanced blocks/brackets/strings, rejects prohibited exploit/targeting APIs,
 * and enforces configured numeric safety bounds.
 */

import {
  ALL_CAPABILITY_IDS,
  type AllowedCapability,
  type CapabilityGroup,
  type DiagnosticIssue,
  type SafetyPolicy,
  type ValidationResult,
} from './types';

export interface LexToken {
  type: 'keyword' | 'ident' | 'number' | 'string' | 'comment' | 'operator' | 'punct';
  value: string;
  line: number;
  column: number;
}

export const DEFAULT_SAFETY_POLICY: SafetyPolicy = {
  strictMode: true,
  allowedGroups: {
    CAMERA: true,
    INPUT: true,
    GUI: true,
    PERFORMANCE: true,
  },
  fovMinLimit: 20,
  fovMaxLimit: 120,
  maxOffsetMagnitude: 15,
  requireExplicitGrant: true,
};

const LUAU_KEYWORDS = new Set([
  'and', 'break', 'do', 'else', 'elseif', 'end', 'false', 'for', 'function',
  'if', 'in', 'local', 'nil', 'not', 'or', 'repeat', 'return', 'then',
  'true', 'until', 'while', 'continue', 'export', 'type',
]);

interface ProhibitedRule {
  pattern: RegExp;
  code: string;
  message: string;
  suggestion: string;
}

const PROHIBITED_API_RULES: ProhibitedRule[] = [
  {
    pattern: /\bloadstring\b/,
    code: 'SEC_DYNAMIC_EXEC',
    message: 'Dynamic code execution via loadstring is prohibited.',
    suggestion: 'Place utility code directly inside the controlled editor.',
  },
  {
    pattern: /\b(getfenv|setfenv)\b/,
    code: 'SEC_ENV_ESCAPE',
    message: 'Environment manipulation (getfenv/setfenv) is blocked.',
    suggestion: 'Use only the explicit COOLEXC capability APIs.',
  },
  {
    pattern: /\b(getrawmetatable|setrawmetatable|hookfunction|hookmetamethod|newcclosure|getgc|gethui)\b/,
    code: 'SEC_CLIENT_HOOK',
    message: 'Client memory or metatable hooking APIs are strictly forbidden.',
    suggestion: 'Remove exploit-environment globals and use standard Studio APIs.',
  },
  {
    pattern: /\bdebug\.(getupvalue|setupvalue|getregistry|setmetatable|getinfo)\b/,
    code: 'SEC_DEBUG_MEMORY',
    message: 'Unrestricted debug introspection is prohibited.',
    suggestion: 'Use Performance.GetMetrics() for supported telemetry.',
  },
  {
    pattern: /\b(writefile|readfile|appendfile|delfile|listfiles|makefolder|isfolder)\b/,
    code: 'SEC_FILESYSTEM',
    message: 'Arbitrary filesystem access is disallowed.',
    suggestion: 'Use the editor Import/Export actions for user-initiated files.',
  },
  {
    pattern: /\b(FireServer|InvokeServer)\b/,
    code: 'SEC_REMOTE_EVENT',
    message: 'RemoteEvent / RemoteFunction invocation is prohibited.',
    suggestion: 'COOLEXC only supports local, non-destructive client customization.',
  },
  {
    pattern: /\b(ServerScriptService|ServerStorage|DataStoreService|HttpService|MessagingService)\b/,
    code: 'SEC_SERVER_ACCESS',
    message: 'Server-side or external network services are not permitted.',
    suggestion: 'Restrict scripts to client-side camera, input, GUI, and performance APIs.',
  },
  {
    pattern: /\b(findBestTarget|isValidTarget|lockedTarget|AimAssistRadius|AimAssistStrength|autoAim|aimLock|triggerBot)\b/i,
    code: 'SEC_TARGETING',
    message: 'Aim assistance, target acquisition, or player locking logic is strictly disallowed.',
    suggestion: 'Keep scope overlays purely visual without scanning or locking onto players.',
  },
  {
    pattern: /\b(syn|fluxus|krnl|getgenv|getrenv|identifyexecutor|rconsoleprint)\b/,
    code: 'SEC_EXECUTOR_GLOBAL',
    message: 'Third-party exploit executor globals are disallowed.',
    suggestion: 'Use Roblox Studio LocalScript or plugin-compatible APIs only.',
  },
];

const API_CAPABILITY_INFERENCE: Array<{ pattern: RegExp; cap: AllowedCapability }> = [
  { pattern: /\bcamera\.(FieldOfView|SetFov)\b|\bCurrentCamera\.FieldOfView\b/i, cap: 'CAMERA.FOV' },
  { pattern: /\bcamera\.(SetOffset|Offset|CFrame)\b|\bCurrentCamera\.CFrame\b/i, cap: 'CAMERA.OFFSET' },
  { pattern: /\bcamera\.(SetSmoothing|Smoothing)\b/i, cap: 'CAMERA.SMOOTHING' },
  { pattern: /\bcamera\.(SetSensitivity|Sensitivity)\b/i, cap: 'CAMERA.SENSITIVITY' },
  { pattern: /\bcamera\.(GetState|GetFov|Read)\b|\bCurrentCamera\b/i, cap: 'CAMERA.READ' },
  { pattern: /\bcamera\.(ApplyPreset|LoadPreset)\b/i, cap: 'CAMERA.PRESETS' },
  { pattern: /\binput\.(Bind|SetKey|Unbind)\b/i, cap: 'INPUT.BINDINGS' },
  { pattern: /\binput\.(SetSensitivity|WheelStep)\b/i, cap: 'INPUT.SENSITIVITY' },
  { pattern: /\binput\.(ShowPrompts|SetDisplay)\b/i, cap: 'INPUT.DISPLAY' },
  { pattern: /\binput\.(SetShortcut)\b/i, cap: 'INPUT.SHORTCUTS' },
  { pattern: /\bvisuals\.(SetScope|SetScopeEnabled|SetVignette)\b|\bScreenGui\b/i, cap: 'GUI.OVERLAY' },
  { pattern: /\bvisuals\.(SetHud|SetHudVisible|SetHudOpacity)\b/i, cap: 'GUI.HUD' },
  { pattern: /\bvisuals\.(SetCrosshair|SetCrosshairStyle|SetCrosshairColor|SetCrosshairSize)\b/i, cap: 'GUI.CROSSHAIR' },
  { pattern: /\bvisuals\.(SetUiScale|SetTextSize)\b/i, cap: 'GUI.SCALE' },
  { pattern: /\bperformance\.(GetFps|GetMetrics|Monitor)\b|\bRenderStepped\b/i, cap: 'PERFORMANCE.MONITOR' },
  { pattern: /\bperformance\.(GetFrameTime|SetShowGraph)\b/i, cap: 'PERFORMANCE.FRAMETIME' },
  { pattern: /\bperformance\.(SetSmoothing|SetDeltaSmoothing)\b/i, cap: 'PERFORMANCE.SMOOTHING' },
  { pattern: /\bperformance\.(SetProfile|GetDiagnostics)\b/i, cap: 'PERFORMANCE.DIAGNOSTICS' },
];

export function stripCommentsPreservingLines(source: string): {
  codeOnly: string;
  commentLines: string[];
  unclosedStringLine: number | null;
  unclosedLongCommentLine: number | null;
} {
  let out = '';
  const commentLines: string[] = [];
  let i = 0;
  let line = 1;
  let unclosedStringLine: number | null = null;
  let unclosedLongCommentLine: number | null = null;

  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];

    // Line or block comment
    if (ch === '-' && next === '-') {
      if (source[i + 2] === '[' && source[i + 3] === '[') {
        const startLine = line;
        const endIdx = source.indexOf(']]', i + 4);
        if (endIdx === -1) {
          unclosedLongCommentLine = startLine;
          commentLines.push(source.slice(i));
          out += source.slice(i).replace(/[^\n]/g, ' ');
          break;
        }
        const raw = source.slice(i, endIdx + 2);
        commentLines.push(raw);
        for (const c of raw) {
          if (c === '\n') {
            out += '\n';
            line++;
          } else {
            out += ' ';
          }
        }
        i = endIdx + 2;
        continue;
      }

      const nl = source.indexOf('\n', i);
      const raw = nl === -1 ? source.slice(i) : source.slice(i, nl);
      commentLines.push(raw);
      out += ' '.repeat(raw.length);
      i += raw.length;
      continue;
    }

    // String literals ("..." or '...')
    if (ch === '"' || ch === "'") {
      const quote = ch;
      const startLine = line;
      let j = i + 1;
      let closed = false;
      while (j < source.length) {
        if (source[j] === '\\') {
          j += 2;
          continue;
        }
        if (source[j] === '\n') {
          break;
        }
        if (source[j] === quote) {
          closed = true;
          j++;
          break;
        }
        j++;
      }
      if (!closed) {
        unclosedStringLine = startLine;
      }
      // Replace string contents with spaces so words inside strings don't trigger security false positives
      out += quote + ' '.repeat(Math.max(0, j - i - (closed ? 2 : 1))) + (closed ? quote : '');
      i = j;
      continue;
    }

    if (ch === '\n') line++;
    out += ch;
    i++;
  }

  return { codeOnly: out, commentLines, unclosedStringLine, unclosedLongCommentLine };
}

export function extractDeclaredCapabilities(source: string): string[] {
  const found: string[] = [];
  const regex = /^\s*--\s*@capability\s+([A-Za-z0-9_.*-]+)/gim;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(source)) !== null) {
    const cap = match[1].trim().toUpperCase();
    if (!found.includes(cap)) {
      found.push(cap);
    }
  }
  return found;
}

function getLineCol(text: string, index: number): { line: number; column: number } {
  const slice = text.slice(0, index);
  const lines = slice.split('\n');
  return { line: lines.length, column: lines[lines.length - 1].length + 1 };
}

export function checkBalancedSyntax(
  codeOnly: string,
  unclosedStringLine: number | null,
  unclosedLongCommentLine: number | null
): DiagnosticIssue[] {
  const issues: DiagnosticIssue[] = [];

  if (unclosedStringLine !== null) {
    issues.push({
      line: unclosedStringLine,
      column: 1,
      severity: 'error',
      code: 'SYN_UNCLOSED_STRING',
      message: `Unclosed string literal starting on line ${unclosedStringLine}.`,
      suggestion: 'Add the matching quotation mark before the end of the line.',
    });
  }

  if (unclosedLongCommentLine !== null) {
    issues.push({
      line: unclosedLongCommentLine,
      column: 1,
      severity: 'error',
      code: 'SYN_UNCLOSED_COMMENT',
      message: `Unclosed block comment (--[[) starting on line ${unclosedLongCommentLine}.`,
      suggestion: 'Close the block comment with ]].',
    });
  }

  // Bracket balance
  const pairs: Record<string, string> = { '(': ')', '{': '}', '[': ']' };
  const closers = new Set([')', '}', ']']);
  const stack: Array<{ ch: string; line: number; column: number }> = [];
  let line = 1;
  let col = 0;

  for (let i = 0; i < codeOnly.length; i++) {
    const ch = codeOnly[i];
    if (ch === '\n') {
      line++;
      col = 0;
      continue;
    }
    col++;
    if (pairs[ch]) {
      stack.push({ ch, line, column: col });
    } else if (closers.has(ch)) {
      const top = stack.pop();
      if (!top || pairs[top.ch] !== ch) {
        issues.push({
          line,
          column: col,
          severity: 'error',
          code: 'SYN_MISMATCH_BRACKET',
          message: `Unexpected closing '${ch}' with no matching opener.`,
        });
      }
    }
  }

  for (const unclosed of stack) {
    issues.push({
      line: unclosed.line,
      column: unclosed.column,
      severity: 'error',
      code: 'SYN_UNCLOSED_BRACKET',
      message: `Unclosed '${unclosed.ch}' opened on line ${unclosed.line}.`,
    });
  }

  // Block balance (Luau: function / if / for / while / do vs end; repeat vs until)
  const blockStack: Array<{ token: string; line: number }> = [];
  const lines = codeOnly.split('\n');
  for (let ln = 0; ln < lines.length; ln++) {
    const tokens = lines[ln].match(/\b[A-Za-z_][A-Za-z0-9_]*\b/g) ?? [];
    for (let t = 0; t < tokens.length; t++) {
      const tok = tokens[t];
      // 'do' after 'for' or 'while' continues the same block rather than opening a second one
      if (tok === 'function' || tok === 'if' || tok === 'for' || tok === 'while') {
        blockStack.push({ token: tok, line: ln + 1 });
      } else if (tok === 'do') {
        const top = blockStack[blockStack.length - 1];
        if (!top || (top.token !== 'for' && top.token !== 'while')) {
          blockStack.push({ token: 'do', line: ln + 1 });
        }
      } else if (tok === 'repeat') {
        blockStack.push({ token: 'repeat', line: ln + 1 });
      } else if (tok === 'until') {
        const top = blockStack.pop();
        if (!top || top.token !== 'repeat') {
          issues.push({
            line: ln + 1,
            column: 1,
            severity: 'error',
            code: 'SYN_UNMATCHED_UNTIL',
            message: `'until' on line ${ln + 1} has no matching 'repeat'.`,
          });
        }
      } else if (tok === 'end') {
        const top = blockStack.pop();
        if (!top) {
          issues.push({
            line: ln + 1,
            column: 1,
            severity: 'error',
            code: 'SYN_UNMATCHED_END',
            message: `Unexpected 'end' on line ${ln + 1}.`,
          });
        }
      }
    }
  }

  for (const open of blockStack) {
    issues.push({
      line: open.line,
      column: 1,
      severity: 'error',
      code: 'SYN_UNCLOSED_BLOCK',
      message: `Unclosed '${open.token}' block started on line ${open.line} (missing '${open.token === 'repeat' ? 'until' : 'end'}').`,
    });
  }

  return issues;
}

export function validateNumericLimits(codeOnly: string, policy: SafetyPolicy): DiagnosticIssue[] {
  const issues: DiagnosticIssue[] = [];

  const fovRegex = /(?:FieldOfView\s*=\s*|SetFov\s*\(\s*)(-?\d+(?:\.\d+)?)/g;
  let m: RegExpExecArray | null;
  while ((m = fovRegex.exec(codeOnly)) !== null) {
    const val = Number(m[1]);
    const pos = getLineCol(codeOnly, m.index);
    if (val < policy.fovMinLimit || val > policy.fovMaxLimit) {
      issues.push({
        line: pos.line,
        column: pos.column,
        severity: 'error',
        code: 'LIM_FOV_BOUNDS',
        message: `FOV value ${val} is outside allowed bounds (${policy.fovMinLimit}–${policy.fovMaxLimit}).`,
        suggestion: `Adjust FieldOfView to stay within ${policy.fovMinLimit}–${policy.fovMaxLimit}.`,
      });
    }
  }

  const smoothRegex = /SetSmoothing\s*\(\s*(-?\d+(?:\.\d+)?)/g;
  while ((m = smoothRegex.exec(codeOnly)) !== null) {
    const val = Number(m[1]);
    const pos = getLineCol(codeOnly, m.index);
    if (val < 0 || val > 0.95) {
      issues.push({
        line: pos.line,
        column: pos.column,
        severity: 'error',
        code: 'LIM_SMOOTHING_BOUNDS',
        message: `Smoothing value ${val} is outside safe range (0.0–0.95).`,
      });
    }
  }

  const sensRegex = /SetSensitivity\s*\(\s*(-?\d+(?:\.\d+)?)/g;
  while ((m = sensRegex.exec(codeOnly)) !== null) {
    const val = Number(m[1]);
    const pos = getLineCol(codeOnly, m.index);
    if (val < 0.05 || val > 5.0) {
      issues.push({
        line: pos.line,
        column: pos.column,
        severity: 'error',
        code: 'LIM_SENSITIVITY_BOUNDS',
        message: `Sensitivity value ${val} is outside safe range (0.05–5.0).`,
      });
    }
  }

  const offsetRegex = /SetOffset\s*\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/g;
  while ((m = offsetRegex.exec(codeOnly)) !== null) {
    const x = Number(m[1]);
    const y = Number(m[2]);
    const z = Number(m[3]);
    const mag = Math.hypot(x, y, z);
    const pos = getLineCol(codeOnly, m.index);
    if (mag > policy.maxOffsetMagnitude) {
      issues.push({
        line: pos.line,
        column: pos.column,
        severity: 'error',
        code: 'LIM_OFFSET_BOUNDS',
        message: `Camera offset magnitude (${mag.toFixed(1)}) exceeds limit (${policy.maxOffsetMagnitude}).`,
      });
    }
  }

  const scaleRegex = /SetUiScale\s*\(\s*(-?\d+(?:\.\d+)?)/g;
  while ((m = scaleRegex.exec(codeOnly)) !== null) {
    const val = Number(m[1]);
    const pos = getLineCol(codeOnly, m.index);
    if (val < 0.75 || val > 1.3) {
      issues.push({
        line: pos.line,
        column: pos.column,
        severity: 'error',
        code: 'LIM_UI_SCALE',
        message: `UI scale ${val} is outside safe range (0.75–1.30).`,
      });
    }
  }

  return issues;
}

export function validateScriptSecurity(
  source: string,
  policy: SafetyPolicy = DEFAULT_SAFETY_POLICY
): ValidationResult {
  const { codeOnly, unclosedStringLine, unclosedLongCommentLine } = stripCommentsPreservingLines(source);
  const syntaxErrors = checkBalancedSyntax(codeOnly, unclosedStringLine, unclosedLongCommentLine);
  const securityViolations: DiagnosticIssue[] = [];
  const warnings: DiagnosticIssue[] = [];

  // Check prohibited API calls
  for (const rule of PROHIBITED_API_RULES) {
    const globalRegex = new RegExp(rule.pattern.source, rule.pattern.flags.includes('g') ? rule.pattern.flags : rule.pattern.flags + 'g');
    let match: RegExpExecArray | null;
    while ((match = globalRegex.exec(codeOnly)) !== null) {
      const pos = getLineCol(codeOnly, match.index);
      securityViolations.push({
        line: pos.line,
        column: pos.column,
        severity: 'error',
        code: rule.code,
        message: rule.message,
        suggestion: rule.suggestion,
      });
    }
  }

  // Check declared capabilities
  const declaredCapabilities = extractDeclaredCapabilities(source);
  const allowedSet = new Set<string>(ALL_CAPABILITY_IDS);
  const unauthorizedCapabilities: string[] = [];

  for (const cap of declaredCapabilities) {
    if (!allowedSet.has(cap)) {
      unauthorizedCapabilities.push(cap);
      securityViolations.push({
        line: 1,
        column: 1,
        severity: 'error',
        code: 'CAP_UNAUTHORIZED',
        message: `Declared capability "${cap}" is not permitted in COOLEXC.`,
        suggestion: 'Remove disallowed capability requests. Only CAMERA, INPUT, GUI, and PERFORMANCE scopes are supported.',
      });
    } else {
      const group = cap.split('.')[0] as CapabilityGroup;
      if (!policy.allowedGroups[group]) {
        unauthorizedCapabilities.push(cap);
        securityViolations.push({
          line: 1,
          column: 1,
          severity: 'error',
          code: 'CAP_GROUP_DISABLED',
          message: `Capability group "${group}" is currently disabled in Settings > Safety.`,
          suggestion: `Re-enable ${group} capabilities in Settings or remove the request.`,
        });
      }
    }
  }

  // Infer API capabilities from code
  const inferredSet = new Set<AllowedCapability>();
  for (const entry of API_CAPABILITY_INFERENCE) {
    if (entry.pattern.test(codeOnly)) {
      inferredSet.add(entry.cap);
      const group = entry.cap.split('.')[0] as CapabilityGroup;
      if (!policy.allowedGroups[group]) {
        securityViolations.push({
          line: 1,
          column: 1,
          severity: 'error',
          code: 'CAP_GROUP_DISABLED',
          message: `Script uses "${entry.cap}", but group "${group}" is disabled in Safety Policy.`,
        });
      }
    }
  }

  const inferredCapabilities = Array.from(inferredSet);

  // Warn if strict mode and inferred capability wasn't declared
  if (policy.strictMode) {
    for (const inf of inferredCapabilities) {
      if (!declaredCapabilities.includes(inf)) {
        warnings.push({
          line: 1,
          column: 1,
          severity: 'warning',
          code: 'CAP_UNDECLARED',
          message: `Script uses ${inf} without an explicit "-- @capability ${inf}" header.`,
          suggestion: `Add "-- @capability ${inf}" at the top of the script.`,
        });
      }
    }
  }

  const requiredAllowedSet = new Set<AllowedCapability>(inferredCapabilities);
  for (const cap of declaredCapabilities) {
    if (allowedSet.has(cap)) {
      requiredAllowedSet.add(cap as AllowedCapability);
    }
  }

  const numericViolations = validateNumericLimits(codeOnly, policy);

  const valid =
    syntaxErrors.length === 0 &&
    securityViolations.length === 0 &&
    unauthorizedCapabilities.length === 0 &&
    numericViolations.length === 0;

  return {
    valid,
    syntaxErrors,
    securityViolations,
    warnings,
    declaredCapabilities,
    inferredCapabilities,
    unauthorizedCapabilities,
    requiredAllowedCapabilities: Array.from(requiredAllowedSet),
    numericViolations,
  };
}

export function isLuauKeyword(word: string): boolean {
  return LUAU_KEYWORDS.has(word);
}

/**
 * Simple line tokenizer used for Luau syntax highlighting in the editor.
 */
export function tokenizeLuauLine(lineText: string): Array<{ text: string; kind: 'plain' | 'keyword' | 'string' | 'comment' | 'number' | 'directive' | 'api' }> {
  const tokens: Array<{ text: string; kind: 'plain' | 'keyword' | 'string' | 'comment' | 'number' | 'directive' | 'api' }> = [];
  let i = 0;

  while (i < lineText.length) {
    const ch = lineText[i];

    // Comments & @capability directives
    if (ch === '-' && lineText[i + 1] === '-') {
      const rest = lineText.slice(i);
      const isDirective = /--\s*@capability\b/.test(rest);
      tokens.push({ text: rest, kind: isDirective ? 'directive' : 'comment' });
      break;
    }

    // Strings
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < lineText.length) {
        if (lineText[j] === '\\') {
          j += 2;
          continue;
        }
        if (lineText[j] === ch) {
          j++;
          break;
        }
        j++;
      }
      tokens.push({ text: lineText.slice(i, j), kind: 'string' });
      i = j;
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < lineText.length && /[0-9._]/.test(lineText[j])) j++;
      tokens.push({ text: lineText.slice(i, j), kind: 'number' });
      i = j;
      continue;
    }

    // Identifiers & keywords
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < lineText.length && /[A-Za-z0-9_]/.test(lineText[j])) j++;
      const word = lineText.slice(i, j);
      if (LUAU_KEYWORDS.has(word)) {
        tokens.push({ text: word, kind: 'keyword' });
      } else if (
        ['camera', 'input', 'visuals', 'performance', 'Players', 'RunService', 'UserInputService', 'TweenService', 'ScreenGui', 'Frame', 'TextLabel', 'TextButton', 'UICorner', 'CFrame', 'Enum', 'workspace'].includes(word)
      ) {
        tokens.push({ text: word, kind: 'api' });
      } else {
        tokens.push({ text: word, kind: 'plain' });
      }
      i = j;
      continue;
    }

    tokens.push({ text: ch, kind: 'plain' });
    i++;
  }

  return tokens;
}

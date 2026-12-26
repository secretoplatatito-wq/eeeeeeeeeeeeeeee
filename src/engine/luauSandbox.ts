/**
 * Controlled Luau sandbox runtime for COOLEXC.
 * Scripts NEVER receive unrestricted globals. Every mutation passes through
 * capability-gated API calls validated against the user's explicit permission grants.
 */

import { applyBindingMap, normalizeKeyName } from './inputLogic';
import { validateScriptSecurity } from './permissions';
import type {
  AllowedCapability,
  AutocompleteItem,
  ConsoleEntry,
  CoolexcState,
  CrosshairStyle,
  InputActionId,
  PerformanceProfile,
  TextScaleOption,
  ValidationResult,
} from './types';

export interface SandboxRunResult {
  status: 'success' | 'rejected' | 'error';
  validation: ValidationResult;
  nextState: CoolexcState;
  previousState: CoolexcState;
  output: ConsoleEntry[];
  mutations: string[];
  capabilitiesUsed: AllowedCapability[];
  summary: string;
}

export const LUAU_AUTOCOMPLETE_ITEMS: AutocompleteItem[] = [
  { label: '-- @capability CAMERA.FOV', insertText: '-- @capability CAMERA.FOV', kind: 'capability', detail: 'Declare FOV adjustment permission' },
  { label: '-- @capability CAMERA.SMOOTHING', insertText: '-- @capability CAMERA.SMOOTHING', kind: 'capability', detail: 'Declare camera smoothing permission' },
  { label: '-- @capability CAMERA.OFFSET', insertText: '-- @capability CAMERA.OFFSET', kind: 'capability', detail: 'Declare reversible offset permission' },
  { label: '-- @capability CAMERA.SENSITIVITY', insertText: '-- @capability CAMERA.SENSITIVITY', kind: 'capability', detail: 'Declare mouse/touch sensitivity permission' },
  { label: '-- @capability INPUT.BINDINGS', insertText: '-- @capability INPUT.BINDINGS', kind: 'capability', detail: 'Declare local keybind mapping permission' },
  { label: '-- @capability GUI.OVERLAY', insertText: '-- @capability GUI.OVERLAY', kind: 'capability', detail: 'Declare personal scope/overlay permission' },
  { label: '-- @capability GUI.HUD', insertText: '-- @capability GUI.HUD', kind: 'capability', detail: 'Declare personal HUD toggle permission' },
  { label: '-- @capability GUI.CROSSHAIR', insertText: '-- @capability GUI.CROSSHAIR', kind: 'capability', detail: 'Declare crosshair styling permission' },
  { label: '-- @capability GUI.SCALE', insertText: '-- @capability GUI.SCALE', kind: 'capability', detail: 'Declare UI scale and text size permission' },
  { label: '-- @capability PERFORMANCE.DIAGNOSTICS', insertText: '-- @capability PERFORMANCE.DIAGNOSTICS', kind: 'capability', detail: 'Declare performance profile permission' },
  { label: 'camera.SetFov(fov)', insertText: 'camera.SetFov(80)', kind: 'method', detail: 'Set personal FieldOfView within safety limits' },
  { label: 'camera.SetSmoothing(value)', insertText: 'camera.SetSmoothing(0.72)', kind: 'method', detail: 'Set camera angle damping (0.0 – 0.95)' },
  { label: 'camera.SetSensitivity(value)', insertText: 'camera.SetSensitivity(1.1)', kind: 'method', detail: 'Set mouse sensitivity multiplier (0.05 – 5.0)' },
  { label: 'camera.SetOffset(x, y, z)', insertText: 'camera.SetOffset(0, 1.5, 0)', kind: 'method', detail: 'Apply reversible local camera position offset' },
  { label: 'camera.SetZoom(level)', insertText: 'camera.SetZoom(2.0)', kind: 'method', detail: 'Adjust optical zoom ratio (1.0 – 6.0)' },
  { label: 'camera.SetFreecam(enabled)', insertText: 'camera.SetFreecam(true)', kind: 'method', detail: 'Toggle compatible personal freecam mode' },
  { label: 'camera.Reset()', insertText: 'camera.Reset()', kind: 'method', detail: 'Restore baseline camera settings' },
  { label: 'input.Bind(action, key)', insertText: 'input.Bind("forward", "O")', kind: 'method', detail: 'Rebind local action key (e.g. forward, left, backward, right)' },
  { label: 'visuals.SetScopeEnabled(bool)', insertText: 'visuals.SetScopeEnabled(true)', kind: 'method', detail: 'Toggle visual-only scope overlay' },
  { label: 'visuals.SetHudVisible(bool)', insertText: 'visuals.SetHudVisible(true)', kind: 'method', detail: 'Show or hide personal HUD' },
  { label: 'visuals.SetCrosshairStyle(style)', insertText: 'visuals.SetCrosshairStyle("dot")', kind: 'method', detail: 'Style: "off", "cross", "dot", "circle", "brackets"' },
  { label: 'visuals.SetCrosshairColor(hex)', insertText: 'visuals.SetCrosshairColor("#a78bfa")', kind: 'method', detail: 'Set visual crosshair hex color' },
  { label: 'visuals.SetUiScale(scale)', insertText: 'visuals.SetUiScale(1.0)', kind: 'method', detail: 'Scale interface (0.75 – 1.30)' },
  { label: 'visuals.SetTextSize(mode)', insertText: 'visuals.SetTextSize("default")', kind: 'method', detail: 'Text size: "compact", "default", "large"' },
  { label: 'performance.SetProfile(name)', insertText: 'performance.SetProfile("BALANCED")', kind: 'method', detail: 'Profile: "POTATO", "BALANCED", "QUALITY", "ADVANCED"' },
  { label: 'performance.SetShowGraph(bool)', insertText: 'performance.SetShowGraph(true)', kind: 'method', detail: 'Show or hide frame-time graph' },
  { label: 'print(message)', insertText: 'print("Applied preset")', kind: 'keyword', detail: 'Log message to COOLEXC output console' },
  { label: 'warn(message)', insertText: 'warn("Check binding compatibility")', kind: 'keyword', detail: 'Log warning to COOLEXC console' },
];

function nowStamp(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

let entryCounter = 1;
function makeLog(level: ConsoleEntry['level'], source: string, message: string): ConsoleEntry {
  return {
    id: `log-${Date.now()}-${entryCounter++}`,
    timestamp: nowStamp(),
    level,
    source,
    message,
  };
}

function cloneState(state: CoolexcState): CoolexcState {
  return JSON.parse(JSON.stringify(state)) as CoolexcState;
}

function resolveArg(raw: string, locals: Map<string, string | number | boolean>): string | number | boolean {
  const trimmed = raw.trim();
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1);
  }
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) return Number(trimmed);
  if (locals.has(trimmed)) return locals.get(trimmed)!;
  return trimmed;
}

function splitArgs(argString: string): string[] {
  const result: string[] = [];
  let current = '';
  let quote: string | null = null;
  for (let i = 0; i < argString.length; i++) {
    const ch = argString[i];
    if ((ch === '"' || ch === "'") && argString[i - 1] !== '\\') {
      if (quote === ch) quote = null;
      else if (!quote) quote = ch;
      current += ch;
    } else if (ch === ',' && !quote) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) result.push(current.trim());
  return result;
}

const VALID_ACTIONS = new Set<InputActionId>([
  'forward', 'backward', 'left', 'right', 'zoomModifier',
  'freecamToggle', 'cameraReset', 'scopeToggle', 'hudToggle', 'jump', 'sprint',
]);

const VALID_CROSSHAIRS = new Set<CrosshairStyle>(['off', 'cross', 'dot', 'circle', 'brackets']);
const VALID_PROFILES = new Set<PerformanceProfile>(['POTATO', 'BALANCED', 'QUALITY', 'ADVANCED']);
const VALID_TEXT_SIZES = new Set<TextScaleOption>(['compact', 'default', 'large']);

export function executeControlledScript(
  scriptName: string,
  source: string,
  currentState: CoolexcState,
  grantedCapabilities: AllowedCapability[]
): SandboxRunResult {
  const previousState = cloneState(currentState);
  const nextState = cloneState(currentState);
  const output: ConsoleEntry[] = [];
  const mutations: string[] = [];
  const capabilitiesUsed = new Set<AllowedCapability>();

  const validation = validateScriptSecurity(source, currentState.safety);

  if (!validation.valid) {
    for (const err of validation.syntaxErrors) {
      output.push(makeLog('error', scriptName, `Line ${err.line} [${err.code}]: ${err.message}`));
    }
    for (const sec of validation.securityViolations) {
      output.push(makeLog('error', scriptName, `Line ${sec.line} [${sec.code}]: ${sec.message}`));
    }
    for (const lim of validation.numericViolations) {
      output.push(makeLog('error', scriptName, `Line ${lim.line} [${lim.code}]: ${lim.message}`));
    }
    return {
      status: 'rejected',
      validation,
      nextState: previousState,
      previousState,
      output,
      mutations: [],
      capabilitiesUsed: [],
      summary: `Blocked: ${validation.securityViolations.length} security, ${validation.syntaxErrors.length} syntax, ${validation.numericViolations.length} limit issue(s).`,
    };
  }

  // Enforce explicit permission grants when policy requires it
  const grantedSet = new Set<AllowedCapability>(grantedCapabilities);
  if (currentState.safety.requireExplicitGrant) {
    const missing = validation.requiredAllowedCapabilities.filter((c) => !grantedSet.has(c));
    if (missing.length > 0) {
      output.push(
        makeLog(
          'error',
          scriptName,
          `Missing permission grant(s): ${missing.join(', ')}. Approve requested capabilities before running.`
        )
      );
      return {
        status: 'rejected',
        validation,
        nextState: previousState,
        previousState,
        output,
        mutations: [],
        capabilitiesUsed: [],
        summary: `Awaiting permission grant for ${missing.join(', ')}.`,
      };
    }
  }

  const requireCap = (cap: AllowedCapability, actionLabel: string): boolean => {
    if (currentState.safety.requireExplicitGrant && !grantedSet.has(cap)) {
      output.push(makeLog('error', scriptName, `Capability "${cap}" denied while calling ${actionLabel}.`));
      return false;
    }
    capabilitiesUsed.add(cap);
    return true;
  };

  const locals = new Map<string, string | number | boolean>();
  const lines = source.split('\n');
  let runtimeError: string | null = null;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].replace(/--.*$/, '').trim();
    if (!raw) continue;
    if (raw === 'end' || raw.startsWith('if ') || raw.startsWith('elseif ') || raw === 'else') continue;

    // local x = value
    const localMatch = raw.match(/^local\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/);
    if (localMatch) {
      locals.set(localMatch[1], resolveArg(localMatch[2], locals));
      continue;
    }

    // camera.FieldOfView = num
    const fovAssign = raw.match(/^camera\.FieldOfView\s*=\s*(.+)$/);
    if (fovAssign) {
      const val = Number(resolveArg(fovAssign[1], locals));
      if (!Number.isFinite(val)) {
        runtimeError = `Line ${i + 1}: Invalid numeric value for FieldOfView.`;
        break;
      }
      if (!requireCap('CAMERA.FOV', 'camera.FieldOfView')) {
        runtimeError = `Line ${i + 1}: Permission denied (CAMERA.FOV).`;
        break;
      }
      const clamped = Math.max(nextState.safety.fovMinLimit, Math.min(nextState.safety.fovMaxLimit, val));
      nextState.camera.fov = clamped;
      nextState.camera.baseFov = clamped;
      mutations.push(`Camera FOV set to ${clamped}°`);
      continue;
    }

    // Method call: object.Method(args) or object:Method(args)
    const callMatch = raw.match(/^([A-Za-z_][A-Za-z0-9_]*)(?:[.:]([A-Za-z_][A-Za-z0-9_]*))?\((.*)\)$/);
    if (callMatch) {
      const obj = callMatch[1];
      const method = callMatch[2] ?? '';
      const args = splitArgs(callMatch[3]).map((a) => resolveArg(a, locals));

      if (!method && obj === 'print') {
        output.push(makeLog('info', scriptName, args.map(String).join(' ')));
        continue;
      }
      if (!method && obj === 'warn') {
        output.push(makeLog('warn', scriptName, args.map(String).join(' ')));
        continue;
      }
      if (!method && obj === 'error') {
        runtimeError = String(args[0] ?? 'Script raised an error.');
        output.push(makeLog('error', scriptName, runtimeError));
        break;
      }

      if (obj === 'camera') {
        if (method === 'SetFov') {
          if (!requireCap('CAMERA.FOV', 'camera.SetFov')) break;
          const v = Number(args[0]);
          if (Number.isFinite(v)) {
            const clamped = Math.max(nextState.safety.fovMinLimit, Math.min(nextState.safety.fovMaxLimit, v));
            nextState.camera.fov = clamped;
            nextState.camera.baseFov = clamped;
            mutations.push(`Camera FOV set to ${clamped}°`);
          }
        } else if (method === 'SetSmoothing') {
          if (!requireCap('CAMERA.SMOOTHING', 'camera.SetSmoothing')) break;
          const v = Number(args[0]);
          if (Number.isFinite(v)) {
            const clamped = Math.max(0, Math.min(0.95, v));
            nextState.camera.smoothing = clamped;
            mutations.push(`Camera smoothing set to ${clamped.toFixed(2)}`);
          }
        } else if (method === 'SetSensitivity') {
          if (!requireCap('CAMERA.SENSITIVITY', 'camera.SetSensitivity')) break;
          const v = Number(args[0]);
          if (Number.isFinite(v)) {
            const clamped = Math.max(0.05, Math.min(5.0, v));
            nextState.camera.mouseSensitivity = clamped;
            mutations.push(`Camera sensitivity set to ${clamped.toFixed(2)}×`);
          }
        } else if (method === 'SetOffset') {
          if (!requireCap('CAMERA.OFFSET', 'camera.SetOffset')) break;
          const x = Number(args[0] ?? 0);
          const y = Number(args[1] ?? 0);
          const z = Number(args[2] ?? 0);
          const mag = Math.hypot(x, y, z);
          if (mag <= nextState.safety.maxOffsetMagnitude) {
            nextState.camera.offsetX = x;
            nextState.camera.offsetY = y;
            nextState.camera.offsetZ = z;
            mutations.push(`Camera offset set to (${x}, ${y}, ${z})`);
          }
        } else if (method === 'SetZoom') {
          if (!requireCap('CAMERA.FOV', 'camera.SetZoom')) break;
          const z = Math.max(1, Math.min(6, Number(args[0] ?? 1)));
          nextState.camera.zoomLevel = z;
          mutations.push(`Camera zoom set to ${z.toFixed(1)}×`);
        } else if (method === 'SetFreecam') {
          if (!requireCap('CAMERA.OFFSET', 'camera.SetFreecam')) break;
          nextState.camera.freecamEnabled = Boolean(args[0]);
          mutations.push(`Freecam ${nextState.camera.freecamEnabled ? 'enabled' : 'disabled'}`);
        } else if (method === 'Reset') {
          if (!requireCap('CAMERA.FOV', 'camera.Reset')) break;
          nextState.camera.fov = 70;
          nextState.camera.baseFov = 70;
          nextState.camera.zoomLevel = 1;
          nextState.camera.offsetX = 0;
          nextState.camera.offsetY = 0;
          nextState.camera.offsetZ = 0;
          nextState.camera.freecamEnabled = false;
          mutations.push('Camera reset to baseline');
        }
        continue;
      }

      if (obj === 'input') {
        if (method === 'Bind') {
          if (!requireCap('INPUT.BINDINGS', 'input.Bind')) break;
          const action = String(args[0]) as InputActionId;
          const key = normalizeKeyName(String(args[1] ?? ''));
          if (VALID_ACTIONS.has(action) && key) {
            nextState.input.bindings = applyBindingMap(nextState.input.bindings, { [action]: key });
            mutations.push(`Bound "${action}" to ${key}`);
          } else {
            output.push(makeLog('warn', scriptName, `Unknown action "${action}" on line ${i + 1}.`));
          }
        }
        continue;
      }

      if (obj === 'visuals') {
        if (method === 'SetScopeEnabled') {
          if (!requireCap('GUI.OVERLAY', 'visuals.SetScopeEnabled')) break;
          nextState.camera.scopeEnabled = Boolean(args[0]);
          mutations.push(`Scope overlay ${nextState.camera.scopeEnabled ? 'enabled' : 'disabled'}`);
        } else if (method === 'SetHudVisible') {
          if (!requireCap('GUI.HUD', 'visuals.SetHudVisible')) break;
          nextState.visuals.hudVisible = Boolean(args[0]);
          nextState.camera.showHud = Boolean(args[0]);
          mutations.push(`HUD ${nextState.visuals.hudVisible ? 'shown' : 'hidden'}`);
        } else if (method === 'SetCrosshairStyle') {
          if (!requireCap('GUI.CROSSHAIR', 'visuals.SetCrosshairStyle')) break;
          const style = String(args[0]).toLowerCase() as CrosshairStyle;
          if (VALID_CROSSHAIRS.has(style)) {
            nextState.visuals.crosshairStyle = style;
            mutations.push(`Crosshair style set to ${style}`);
          }
        } else if (method === 'SetCrosshairColor') {
          if (!requireCap('GUI.CROSSHAIR', 'visuals.SetCrosshairColor')) break;
          const color = String(args[0]);
          if (/^#[0-9a-fA-F]{6}$/.test(color)) {
            nextState.visuals.crosshairColor = color;
            mutations.push(`Crosshair color set to ${color}`);
          }
        } else if (method === 'SetUiScale') {
          if (!requireCap('GUI.SCALE', 'visuals.SetUiScale')) break;
          const scale = Math.max(0.75, Math.min(1.3, Number(args[0] ?? 1)));
          nextState.visuals.uiScale = scale;
          mutations.push(`UI scale set to ${Math.round(scale * 100)}%`);
        } else if (method === 'SetTextSize') {
          if (!requireCap('GUI.SCALE', 'visuals.SetTextSize')) break;
          const size = String(args[0]).toLowerCase() as TextScaleOption;
          if (VALID_TEXT_SIZES.has(size)) {
            nextState.visuals.textSize = size;
            mutations.push(`Text size set to ${size}`);
          }
        }
        continue;
      }

      if (obj === 'performance') {
        if (method === 'SetProfile') {
          if (!requireCap('PERFORMANCE.DIAGNOSTICS', 'performance.SetProfile')) break;
          const profile = String(args[0]).toUpperCase() as PerformanceProfile;
          if (VALID_PROFILES.has(profile)) {
            nextState.performance.profile = profile;
            mutations.push(`Performance profile set to ${profile}`);
          }
        } else if (method === 'SetShowGraph') {
          if (!requireCap('PERFORMANCE.FRAMETIME', 'performance.SetShowGraph')) break;
          nextState.performance.showFrameGraph = Boolean(args[0]);
          mutations.push(`Frame-time graph ${nextState.performance.showFrameGraph ? 'shown' : 'hidden'}`);
        }
      }
    }
  }

  if (runtimeError) {
    return {
      status: 'error',
      validation,
      nextState: previousState,
      previousState,
      output,
      mutations: [],
      capabilitiesUsed: Array.from(capabilitiesUsed),
      summary: runtimeError,
    };
  }

  output.push(
    makeLog(
      'success',
      scriptName,
      mutations.length > 0
        ? `Executed cleanly. Applied ${mutations.length} reversible change(s): ${mutations.join('; ')}.`
        : 'Executed cleanly with no state changes.'
    )
  );

  return {
    status: 'success',
    validation,
    nextState,
    previousState,
    output,
    mutations,
    capabilitiesUsed: Array.from(capabilitiesUsed),
    summary: mutations.length > 0 ? `Applied ${mutations.length} reversible change(s).` : 'Completed cleanly.',
  };
}

/**
 * Pure input binding helpers, conflict detection, and accessibility presets.
 */

import type { InputActionId, KeyBindingEntry } from './types';

export interface BindingConflict {
  key: string;
  actions: InputActionId[];
  labels: string[];
}

export const DEFAULT_KEY_BINDINGS: KeyBindingEntry[] = [
  {
    action: 'forward',
    label: 'Move Forward',
    key: 'W',
    defaultKey: 'W',
    category: 'Movement',
    compatibility: 'conditional',
    compatibilityNote: 'Works in Studio/custom controllers; locked if game overrides PlayerModule.',
  },
  {
    action: 'left',
    label: 'Move Left',
    key: 'A',
    defaultKey: 'A',
    category: 'Movement',
    compatibility: 'conditional',
    compatibilityNote: 'Works in Studio/custom controllers; locked if game overrides PlayerModule.',
  },
  {
    action: 'backward',
    label: 'Move Backward',
    key: 'S',
    defaultKey: 'S',
    category: 'Movement',
    compatibility: 'conditional',
    compatibilityNote: 'Works in Studio/custom controllers; locked if game overrides PlayerModule.',
  },
  {
    action: 'right',
    label: 'Move Right',
    key: 'D',
    defaultKey: 'D',
    category: 'Movement',
    compatibility: 'conditional',
    compatibilityNote: 'Works in Studio/custom controllers; locked if game overrides PlayerModule.',
  },
  {
    action: 'zoomModifier',
    label: 'Zoom Modifier (+ Wheel)',
    key: 'J',
    defaultKey: 'J',
    category: 'Camera',
    compatibility: 'overrideable',
    compatibilityNote: 'Handled locally by COOLEXC CameraEngine via UserInputService.',
  },
  {
    action: 'freecamToggle',
    label: 'Toggle Freecam',
    key: 'P',
    defaultKey: 'P',
    category: 'Camera',
    compatibility: 'overrideable',
    compatibilityNote: 'Supported in Roblox Studio & experiences you control.',
  },
  {
    action: 'cameraReset',
    label: 'Reset Camera',
    key: 'R',
    defaultKey: 'R',
    category: 'Camera',
    compatibility: 'overrideable',
    compatibilityNote: 'Immediately restores baseline FOV, offset, and orientation.',
  },
  {
    action: 'scopeToggle',
    label: 'Toggle Scope Overlay',
    key: 'V',
    defaultKey: 'V',
    category: 'Camera',
    compatibility: 'overrideable',
    compatibilityNote: 'Visual-only ScreenGui overlay; zero targeting or aim assist.',
  },
  {
    action: 'hudToggle',
    label: 'Toggle Personal HUD',
    key: 'H',
    defaultKey: 'H',
    category: 'Interface',
    compatibility: 'overrideable',
    compatibilityNote: 'Toggles local COOLEXC overlays without touching game UI.',
  },
  {
    action: 'jump',
    label: 'Jump',
    key: 'Space',
    defaultKey: 'Space',
    category: 'Movement',
    compatibility: 'game-controlled',
    compatibilityNote: 'Often bound directly by Roblox CoreGui / experience actions.',
  },
  {
    action: 'sprint',
    label: 'Sprint / Boost',
    key: 'Shift',
    defaultKey: 'Shift',
    category: 'Movement',
    compatibility: 'conditional',
    compatibilityNote: 'Applied locally for Freecam speed; game sprint may ignore remaps.',
  },
];

export const INPUT_PROFILE_PRESETS: Record<
  string,
  { name: string; description: string; map: Partial<Record<InputActionId, string>> }
> = {
  wasd: {
    name: 'Default (WASD)',
    description: 'Standard left-hand movement with J zoom, P freecam, and R reset.',
    map: {
      forward: 'W',
      left: 'A',
      backward: 'S',
      right: 'D',
      zoomModifier: 'J',
      freecamToggle: 'P',
      cameraReset: 'R',
      scopeToggle: 'V',
      hudToggle: 'H',
      jump: 'Space',
      sprint: 'Shift',
    },
  },
  ojkl: {
    name: 'Right-Hand (OJKL)',
    description: 'Rebinds directional movement to O / J / K / L with U zoom modifier.',
    map: {
      forward: 'O',
      left: 'J',
      backward: 'L',
      right: 'K',
      zoomModifier: 'U',
      freecamToggle: 'P',
      cameraReset: 'R',
      scopeToggle: 'I',
      hudToggle: 'H',
    },
  },
  arrows: {
    name: 'Arrow Navigation',
    description: 'Accessible arrow-key movement with nearby right-side camera shortcuts.',
    map: {
      forward: 'ArrowUp',
      left: 'ArrowLeft',
      backward: 'ArrowDown',
      right: 'ArrowRight',
      zoomModifier: 'Z',
      freecamToggle: 'P',
      cameraReset: 'R',
      scopeToggle: 'X',
      hudToggle: 'H',
    },
  },
  oneHanded: {
    name: 'Compact Left-Hand',
    description: 'Tightly clustered bindings minimizing hand travel for accessibility.',
    map: {
      forward: 'E',
      left: 'S',
      backward: 'D',
      right: 'F',
      zoomModifier: 'Q',
      freecamToggle: 'G',
      cameraReset: 'R',
      scopeToggle: 'C',
      hudToggle: 'Tab',
    },
  },
};

export function normalizeKeyName(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed === ' ') return 'Space';
  if (trimmed.length === 1) return trimmed.toUpperCase();
  if (trimmed === 'Control') return 'Ctrl';
  if (trimmed === 'Meta') return 'Super';
  return trimmed;
}

export function detectBindingConflicts(bindings: KeyBindingEntry[]): BindingConflict[] {
  const byKey = new Map<string, KeyBindingEntry[]>();

  for (const b of bindings) {
    const k = normalizeKeyName(b.key);
    if (!k) continue;
    const list = byKey.get(k) ?? [];
    list.push(b);
    byKey.set(k, list);
  }

  const conflicts: BindingConflict[] = [];
  for (const [key, entries] of byKey.entries()) {
    if (entries.length > 1) {
      conflicts.push({
        key,
        actions: entries.map((e) => e.action),
        labels: entries.map((e) => e.label),
      });
    }
  }

  return conflicts.sort((a, b) => a.key.localeCompare(b.key));
}

export function applyBindingMap(
  bindings: KeyBindingEntry[],
  map: Partial<Record<InputActionId, string>>
): KeyBindingEntry[] {
  return bindings.map((entry) => {
    const next = map[entry.action];
    if (!next) return entry;
    return { ...entry, key: normalizeKeyName(next) };
  });
}

export function restoreDefaultBindings(bindings: KeyBindingEntry[]): KeyBindingEntry[] {
  return bindings.map((entry) => ({ ...entry, key: entry.defaultKey }));
}

export function toRobloxKeyCode(key: string): string {
  const normalized = normalizeKeyName(key);
  const special: Record<string, string> = {
    Space: 'Enum.KeyCode.Space',
    Shift: 'Enum.KeyCode.LeftShift',
    Ctrl: 'Enum.KeyCode.LeftControl',
    Alt: 'Enum.KeyCode.LeftAlt',
    Tab: 'Enum.KeyCode.Tab',
    ArrowUp: 'Enum.KeyCode.Up',
    ArrowDown: 'Enum.KeyCode.Down',
    ArrowLeft: 'Enum.KeyCode.Left',
    ArrowRight: 'Enum.KeyCode.Right',
    Escape: 'Enum.KeyCode.Escape',
  };
  if (special[normalized]) return special[normalized];
  if (/^[A-Z0-9]$/.test(normalized)) {
    const mapNum: Record<string, string> = {
      '0': 'Zero',
      '1': 'One',
      '2': 'Two',
      '3': 'Three',
      '4': 'Four',
      '5': 'Five',
      '6': 'Six',
      '7': 'Seven',
      '8': 'Eight',
      '9': 'Nine',
    };
    return `Enum.KeyCode.${mapNum[normalized] ?? normalized}`;
  }
  return `Enum.KeyCode.${normalized}`;
}

export function findActionForKey(bindings: KeyBindingEntry[], key: string): InputActionId | null {
  const normalized = normalizeKeyName(key);
  const match = bindings.find((b) => normalizeKeyName(b.key) === normalized);
  return match ? match.action : null;
}

export function getBindingKey(bindings: KeyBindingEntry[], action: InputActionId): string {
  return bindings.find((b) => b.action === action)?.key ?? '';
}

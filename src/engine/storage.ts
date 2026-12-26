/**
 * Default state, safe localStorage persistence, and atomic snapshot helpers.
 */

import { DEFAULT_KEY_BINDINGS } from './inputLogic';
import { DEFAULT_SAFETY_POLICY } from './permissions';
import type {
  CoolexcState,
  ExecutionRecord,
  SafetySnapshot,
  SavedProfile,
  ScriptTab,
} from './types';

export const STORAGE_KEYS = {
  state: 'coolexc_state_v1',
  profiles: 'coolexc_profiles_v1',
  snapshots: 'coolexc_snapshots_v1',
  scripts: 'coolexc_scripts_v1',
  history: 'coolexc_history_v1',
} as const;

export function createDefaultState(): CoolexcState {
  return {
    camera: {
      fov: 70,
      baseFov: 70,
      zoomLevel: 1.0,
      minFov: 20,
      maxFov: 120,
      mouseSensitivity: 1.0,
      touchSensitivity: 1.1,
      smoothing: 0.45,
      freecamEnabled: false,
      freecamSpeed: 1.0,
      offsetX: 0,
      offsetY: 0,
      offsetZ: 0,
      showHud: true,
      scopeEnabled: false,
      invertY: false,
    },
    input: {
      bindings: DEFAULT_KEY_BINDINGS.map((b) => ({ ...b })),
      wheelZoomStep: 0.35,
      touchMultiplier: 1.0,
      showKeyPrompts: true,
      activeInputProfileName: 'Default (WASD)',
    },
    visuals: {
      hudVisible: true,
      hudOpacity: 0.9,
      crosshairStyle: 'cross',
      crosshairSize: 10,
      crosshairThickness: 1.5,
      crosshairGap: 4,
      crosshairOpacity: 0.88,
      crosshairColor: '#c4b5fd',
      scopeVignette: 0.78,
      scopeReticleOpacity: 0.92,
      scopeShowMagnification: true,
      scopeRingThickness: 2,
      accentTone: 'violet',
      themeTone: 'obsidian',
      uiScale: 1.0,
      textSize: 'default',
      reducedMotion: false,
    },
    performance: {
      profile: 'BALANCED',
      sampleWindow: 90,
      showFrameGraph: true,
      targetFpsHint: 60,
      cameraDeltaSmoothing: true,
      pausePreviewWhenHidden: true,
    },
    safety: { ...DEFAULT_SAFETY_POLICY, allowedGroups: { ...DEFAULT_SAFETY_POLICY.allowedGroups } },
    modules: {
      camera: true,
      input: true,
      visuals: true,
      performance: true,
      luauSandbox: true,
      safetyRestore: true,
    },
    activePresetId: null,
    activeProfileName: 'Default Workspace',
  };
}

export const INITIAL_SCRIPT_TABS: ScriptTab[] = [
  {
    id: 'tab-camera-setup',
    name: 'smooth_camera.luau',
    description: 'Applies comfortable cinematic FOV, damping, and clean visual crosshair.',
    grantedCapabilities: ['CAMERA.FOV', 'CAMERA.SMOOTHING', 'GUI.CROSSHAIR'],
    code: `-- @capability CAMERA.FOV
-- @capability CAMERA.SMOOTHING
-- @capability GUI.CROSSHAIR

-- Reversible personal camera configuration
local targetFov = 80
local damping = 0.72

camera.SetFov(targetFov)
camera.SetSmoothing(damping)
visuals.SetCrosshairStyle("dot")
visuals.SetCrosshairColor("#a78bfa")

print("Applied smooth camera preset safely.")`,
  },
  {
    id: 'tab-ojkl-binds',
    name: 'ojkl_bindings.luau',
    description: 'Rebinds directional movement keys locally to O / J / K / L.',
    grantedCapabilities: ['INPUT.BINDINGS'],
    code: `-- @capability INPUT.BINDINGS

-- Custom right-hand movement layout
input.Bind("forward", "O")
input.Bind("left", "J")
input.Bind("backward", "L")
input.Bind("right", "K")
input.Bind("zoomModifier", "U")

print("Updated local bindings to O / J / K / L.")`,
  },
  {
    id: 'tab-scope-visual',
    name: 'scope_visual_only.luau',
    description: 'Visual-only scope overlay with zero targeting or aim assist logic.',
    grantedCapabilities: ['CAMERA.FOV', 'CAMERA.SENSITIVITY', 'GUI.OVERLAY'],
    code: `-- @capability CAMERA.FOV
-- @capability CAMERA.SENSITIVITY
-- @capability GUI.OVERLAY

-- Excluded by design: findBestTarget(), lockedTarget, AimAssistRadius
camera.SetZoom(2.5)
camera.SetSensitivity(0.55)
visuals.SetScopeEnabled(true)

print("Enabled visual-only scope overlay.")`,
  },
  {
    id: 'tab-security-test',
    name: 'blocked_demo.luau',
    description: 'Demonstrates how the permission validator rejects disallowed calls.',
    grantedCapabilities: [],
    code: `-- @capability CAMERA.FOV
-- Test script containing prohibited APIs (must be rejected)

local function findBestTarget()
  return nil
end

loadstring("return true")()
camera.SetFov(160)`,
  },
];

export function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveToStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues
  }
}

export function createSnapshot(label: string, state: CoolexcState): SafetySnapshot {
  return {
    id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    state: JSON.parse(JSON.stringify(state)) as CoolexcState,
  };
}

export function createDefaultProfiles(baseState: CoolexcState): SavedProfile[] {
  return [
    {
      id: 'prof-default',
      name: 'Default Workspace',
      updatedAt: 'Built-in baseline',
      snapshot: JSON.parse(JSON.stringify(baseState)) as CoolexcState,
    },
  ];
}

export type { ExecutionRecord };

/**
 * Core type definitions for COOLEXC — Controlled Roblox Client Customization Environment.
 */

export type NavSection =
  | 'home'
  | 'camera'
  | 'controls'
  | 'visuals'
  | 'performance'
  | 'editor'
  | 'settings';

export type CapabilityGroup = 'CAMERA' | 'INPUT' | 'GUI' | 'PERFORMANCE';

export type AllowedCapability =
  | 'CAMERA.READ'
  | 'CAMERA.FOV'
  | 'CAMERA.OFFSET'
  | 'CAMERA.SENSITIVITY'
  | 'CAMERA.SMOOTHING'
  | 'CAMERA.PRESETS'
  | 'INPUT.BINDINGS'
  | 'INPUT.SENSITIVITY'
  | 'INPUT.DISPLAY'
  | 'INPUT.SHORTCUTS'
  | 'GUI.OVERLAY'
  | 'GUI.HUD'
  | 'GUI.CROSSHAIR'
  | 'GUI.SCALE'
  | 'PERFORMANCE.MONITOR'
  | 'PERFORMANCE.FRAMETIME'
  | 'PERFORMANCE.SMOOTHING'
  | 'PERFORMANCE.DIAGNOSTICS';

export interface CapabilityDescriptor {
  id: AllowedCapability;
  group: CapabilityGroup;
  label: string;
  description: string;
}

export const ALLOWED_CAPABILITIES: CapabilityDescriptor[] = [
  { id: 'CAMERA.READ', group: 'CAMERA', label: 'Read Camera', description: 'Inspect current FOV, offset, and orientation.' },
  { id: 'CAMERA.FOV', group: 'CAMERA', label: 'Adjust FOV', description: 'Modify FieldOfView within configured safety bounds.' },
  { id: 'CAMERA.OFFSET', group: 'CAMERA', label: 'Camera Offset', description: 'Apply reversible local CFrame position offsets.' },
  { id: 'CAMERA.SENSITIVITY', group: 'CAMERA', label: 'Camera Sensitivity', description: 'Adjust personal mouse and touch look sensitivity.' },
  { id: 'CAMERA.SMOOTHING', group: 'CAMERA', label: 'Camera Smoothing', description: 'Apply exponential motion damping to camera angles.' },
  { id: 'CAMERA.PRESETS', group: 'CAMERA', label: 'Camera Presets', description: 'Load and save personal camera configurations.' },
  { id: 'INPUT.BINDINGS', group: 'INPUT', label: 'Key Bindings', description: 'Remap local movement and utility hotkeys.' },
  { id: 'INPUT.SENSITIVITY', group: 'INPUT', label: 'Input Sensitivity', description: 'Tune zoom wheel and movement response scaling.' },
  { id: 'INPUT.DISPLAY', group: 'INPUT', label: 'Input Display', description: 'Display active personal key prompts on HUD.' },
  { id: 'INPUT.SHORTCUTS', group: 'INPUT', label: 'Shortcuts', description: 'Configure local toggle shortcuts for COOLEXC tools.' },
  { id: 'GUI.OVERLAY', group: 'GUI', label: 'Personal Overlays', description: 'Render reversible ScreenGui camera overlays.' },
  { id: 'GUI.HUD', group: 'GUI', label: 'HUD Controls', description: 'Toggle and customize personal HUD readouts.' },
  { id: 'GUI.CROSSHAIR', group: 'GUI', label: 'Crosshair Appearance', description: 'Customize personal visual crosshair styling.' },
  { id: 'GUI.SCALE', group: 'GUI', label: 'UI Scale & Text', description: 'Scale COOLEXC interface panels and typography.' },
  { id: 'PERFORMANCE.MONITOR', group: 'PERFORMANCE', label: 'FPS Monitoring', description: 'Read frame rate metrics from RenderStepped.' },
  { id: 'PERFORMANCE.FRAMETIME', group: 'PERFORMANCE', label: 'Frame-Time Graph', description: 'Record frame delta consistency and percentiles.' },
  { id: 'PERFORMANCE.SMOOTHING', group: 'PERFORMANCE', label: 'Motion Smoothing', description: 'Use frame-delta-aware camera smoothing.' },
  { id: 'PERFORMANCE.DIAGNOSTICS', group: 'PERFORMANCE', label: 'Diagnostics', description: 'Expose memory and UI budget telemetry where available.' },
];

export const ALL_CAPABILITY_IDS: AllowedCapability[] = ALLOWED_CAPABILITIES.map((c) => c.id);

export type PerformanceProfile = 'POTATO' | 'BALANCED' | 'QUALITY' | 'ADVANCED';
export type CrosshairStyle = 'off' | 'cross' | 'dot' | 'circle' | 'brackets';
export type AccentTone = 'violet' | 'amethyst' | 'indigo' | 'slate';
export type ThemeTone = 'obsidian' | 'midnight' | 'plum';
export type TextScaleOption = 'compact' | 'default' | 'large';

export interface CameraConfig {
  fov: number;
  baseFov: number;
  zoomLevel: number; // 1.0 - 6.0
  minFov: number;
  maxFov: number;
  mouseSensitivity: number;
  touchSensitivity: number;
  smoothing: number; // 0.0 - 0.95
  freecamEnabled: boolean;
  freecamSpeed: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  showHud: boolean;
  scopeEnabled: boolean;
  invertY: boolean;
}

export type InputActionId =
  | 'forward'
  | 'backward'
  | 'left'
  | 'right'
  | 'zoomModifier'
  | 'freecamToggle'
  | 'cameraReset'
  | 'scopeToggle'
  | 'hudToggle'
  | 'jump'
  | 'sprint';

export type InputCompatibility = 'overrideable' | 'conditional' | 'game-controlled';

export interface KeyBindingEntry {
  action: InputActionId;
  label: string;
  key: string;
  defaultKey: string;
  category: 'Movement' | 'Camera' | 'Interface';
  compatibility: InputCompatibility;
  compatibilityNote: string;
}

export interface InputConfig {
  bindings: KeyBindingEntry[];
  wheelZoomStep: number;
  touchMultiplier: number;
  showKeyPrompts: boolean;
  activeInputProfileName: string;
}

export interface VisualConfig {
  hudVisible: boolean;
  hudOpacity: number;
  crosshairStyle: CrosshairStyle;
  crosshairSize: number;
  crosshairThickness: number;
  crosshairGap: number;
  crosshairOpacity: number;
  crosshairColor: string;
  scopeVignette: number;
  scopeReticleOpacity: number;
  scopeShowMagnification: boolean;
  scopeRingThickness: number;
  accentTone: AccentTone;
  themeTone: ThemeTone;
  uiScale: number; // 0.8 - 1.25
  textSize: TextScaleOption;
  reducedMotion: boolean;
}

export interface PerformanceConfig {
  profile: PerformanceProfile;
  sampleWindow: number;
  showFrameGraph: boolean;
  targetFpsHint: number;
  cameraDeltaSmoothing: boolean;
  pausePreviewWhenHidden: boolean;
}

export interface SafetyPolicy {
  strictMode: boolean;
  allowedGroups: Record<CapabilityGroup, boolean>;
  fovMinLimit: number;
  fovMaxLimit: number;
  maxOffsetMagnitude: number;
  requireExplicitGrant: boolean;
}

export interface ModuleToggleState {
  camera: boolean;
  input: boolean;
  visuals: boolean;
  performance: boolean;
  luauSandbox: boolean;
  safetyRestore: boolean;
}

export interface CoolexcState {
  camera: CameraConfig;
  input: InputConfig;
  visuals: VisualConfig;
  performance: PerformanceConfig;
  safety: SafetyPolicy;
  modules: ModuleToggleState;
  activePresetId: string | null;
  activeProfileName: string;
}

export interface PresetDefinition {
  id: string;
  name: string;
  summary: string;
  description: string;
  requiredCapabilities: AllowedCapability[];
  reversible: boolean;
  supportedEnvironment: string;
  apply: (state: CoolexcState) => Partial<CoolexcState>;
  previewHighlights: string[];
}

export interface SavedProfile {
  id: string;
  name: string;
  updatedAt: string;
  snapshot: CoolexcState;
}

export interface SafetySnapshot {
  id: string;
  label: string;
  timestamp: string;
  state: CoolexcState;
}

export interface ScriptTab {
  id: string;
  name: string;
  code: string;
  grantedCapabilities: AllowedCapability[];
  description?: string;
}

export interface DiagnosticIssue {
  line: number;
  column: number;
  severity: 'error' | 'warning';
  code: string;
  message: string;
  suggestion?: string;
}

export interface ValidationResult {
  valid: boolean;
  syntaxErrors: DiagnosticIssue[];
  securityViolations: DiagnosticIssue[];
  warnings: DiagnosticIssue[];
  declaredCapabilities: string[];
  inferredCapabilities: AllowedCapability[];
  unauthorizedCapabilities: string[];
  requiredAllowedCapabilities: AllowedCapability[];
  numericViolations: DiagnosticIssue[];
}

export interface ConsoleEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'success';
  source: string;
  message: string;
}

export interface ExecutionRecord {
  id: string;
  scriptName: string;
  timestamp: string;
  status: 'success' | 'rejected' | 'error';
  capabilitiesUsed: AllowedCapability[];
  mutations: string[];
  summary: string;
}

export interface FrameTelemetry {
  fps: number;
  frameTimeMs: number;
  avgFrameTimeMs: number;
  low1PercentMs: number;
  jitterMs: number;
  memoryMb: number | null;
  memoryLimitMb: number | null;
  historyMs: number[];
}

export interface AutocompleteItem {
  label: string;
  insertText: string;
  kind: 'api' | 'method' | 'keyword' | 'capability' | 'enum';
  detail: string;
}

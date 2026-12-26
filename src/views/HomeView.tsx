import { ArrowRight, ShieldCheck } from 'lucide-react';
import { FrameTimeGraph } from '../components/FrameTimeGraph';
import { SectionHeader, ToggleSwitch } from '../components/UiPrimitives';
import { BUILT_IN_PRESETS } from '../engine/presets';
import type {
  CoolexcState,
  FrameTelemetry,
  ModuleToggleState,
  NavSection,
  PresetDefinition,
} from '../engine/types';

interface HomeViewProps {
  state: CoolexcState;
  telemetry: FrameTelemetry;
  snapshotCount: number;
  onNavigate: (section: NavSection) => void;
  onApplyPreset: (preset: PresetDefinition) => void;
  onToggleModule: (key: keyof ModuleToggleState, next: boolean) => void;
}

const MODULE_ROWS: Array<{
  key: keyof ModuleToggleState;
  label: string;
  scope: string;
}> = [
  { key: 'camera', label: 'Camera Customization Engine', scope: 'FOV, zoom, offset, smoothing' },
  { key: 'input', label: 'Input Customization Engine', scope: 'Key mapping & conflict checks' },
  { key: 'visuals', label: 'Visual Customization Engine', scope: 'HUD, scope overlay, crosshair' },
  { key: 'performance', label: 'Performance Monitoring Engine', scope: 'Frame-time & memory telemetry' },
  { key: 'luauSandbox', label: 'Controlled Luau Environment', scope: 'Capability-gated validation' },
  { key: 'safetyRestore', label: 'Safety & Restoration System', scope: 'Atomic state snapshots' },
];

export function HomeView({
  state,
  telemetry,
  snapshotCount,
  onNavigate,
  onApplyPreset,
  onToggleModule,
}: HomeViewProps) {
  const activeModules = Object.values(state.modules).filter(Boolean).length;

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Workspace Overview"
        description="Non-destructive client customization environment for Roblox Studio and compatible local experiences. No arbitrary injection, server access, or player manipulation."
        action={
          <button
            type="button"
            onClick={() => onNavigate('camera')}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-medium text-white cx-transition hover:bg-violet-500 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Camera Preview
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        }
      />

      {/* Key Operational Summary Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="cx-glass rounded-xl p-4">
          <div className="text-xs text-[#9f96b8]">Environment Mode</div>
          <div className="mt-1.5 text-base font-semibold text-[#f5f3ff]">Controlled Local</div>
          <div className="mt-1 text-xs text-emerald-300">Studio / LocalScript Ready</div>
        </div>

        <div className="cx-glass rounded-xl p-4">
          <div className="text-xs text-[#9f96b8]">Active Profile</div>
          <div className="mt-1.5 truncate text-base font-semibold text-[#f5f3ff]">
            {state.activeProfileName}
          </div>
          <div className="mt-1 text-xs text-[#9f96b8]">
            {activeModules} of {MODULE_ROWS.length} modules enabled
          </div>
        </div>

        <div className="cx-glass rounded-xl p-4">
          <div className="text-xs text-[#9f96b8]">Live Preview Rate</div>
          <div className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-[#f5f3ff]">
            {telemetry.fps} FPS
          </div>
          <div className="mt-1 font-mono text-xs tabular-nums text-[#9f96b8]">
            {telemetry.avgFrameTimeMs.toFixed(1)} ms avg · {state.performance.profile}
          </div>
        </div>

        <div className="cx-glass rounded-xl p-4">
          <div className="text-xs text-[#9f96b8]">Permission Policy</div>
          <div className="mt-1.5 flex items-center gap-1.5 text-base font-semibold text-[#f5f3ff]">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            {state.safety.strictMode ? 'Strict Enforced' : 'Standard'}
          </div>
          <div className="mt-1 text-xs text-[#9f96b8]">
            {snapshotCount} restore point{snapshotCount === 1 ? '' : 's'} saved
          </div>
        </div>
      </div>

      {/* Main Split: Active Modules + Live Frame-Time Graph */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="cx-glass rounded-xl p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[rgba(196,181,253,0.1)]">
            <h3 className="text-sm font-semibold text-[#f5f3ff]">Core Architecture Modules</h3>
            <button
              type="button"
              onClick={() => onNavigate('editor')}
              className="inline-flex items-center gap-1 text-xs font-medium text-violet-300 hover:text-violet-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Export Luau Modules
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="divide-y divide-[rgba(196,181,253,0.08)]">
            {MODULE_ROWS.map((row) => (
              <div key={row.key} className="py-1">
                <ToggleSwitch
                  checked={state.modules[row.key]}
                  onChange={(next) => onToggleModule(row.key, next)}
                  label={row.label}
                  description={row.scope}
                />
              </div>
            ))}
          </div>
        </section>

        <section className="cx-glass rounded-xl p-5 lg:col-span-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[rgba(196,181,253,0.1)]">
              <h3 className="text-sm font-semibold text-[#f5f3ff]">Frame-Time Monitor</h3>
              <button
                type="button"
                onClick={() => onNavigate('performance')}
                className="text-xs font-medium text-violet-300 hover:text-violet-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open Diagnostics
              </button>
            </div>
            <div className="mt-4">
              <FrameTimeGraph telemetry={telemetry} targetFpsHint={state.performance.targetFpsHint} height={176} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 border-t border-[rgba(196,181,253,0.1)] pt-3 text-xs">
            <div>
              <div className="text-[#9f96b8]">1% Low</div>
              <div className="mt-0.5 font-mono tabular-nums text-[#ede9f6]">
                {telemetry.low1PercentMs.toFixed(1)} ms
              </div>
            </div>
            <div>
              <div className="text-[#9f96b8]">Jitter</div>
              <div className="mt-0.5 font-mono tabular-nums text-[#ede9f6]">
                {telemetry.jitterMs.toFixed(2)} ms
              </div>
            </div>
            <div>
              <div className="text-[#9f96b8]">Memory</div>
              <div className="mt-0.5 font-mono tabular-nums text-[#ede9f6]">
                {telemetry.memoryMb !== null ? `${telemetry.memoryMb} MB` : 'N/A'}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Preset Library */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[#f5f3ff]">Built-In Presets</h3>
            <p className="mt-0.5 text-xs text-[#9f96b8]">
              Every preset declares its required capabilities and can be reverted immediately.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {BUILT_IN_PRESETS.map((preset, idx) => {
            const isActive = state.activePresetId === preset.id;
            const isWideTail = idx === BUILT_IN_PRESETS.length - 1;
            return (
              <div
                key={preset.id}
                className={`cx-glass rounded-xl p-5 flex flex-col justify-between gap-4 cx-transition ${
                  isActive ? 'border-violet-400/60 bg-violet-950/25' : ''
                } ${isWideTail ? 'md:col-span-2 xl:col-span-3 md:flex-row md:items-center' : ''}`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[#f5f3ff]">{preset.name}</h4>
                    <span className="text-xs text-emerald-300 whitespace-nowrap shrink-0">
                      {preset.reversible ? 'Reversible' : 'Manual'}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#b2a9c8]">{preset.summary}</p>
                  <div className="pt-1 text-[11px] font-mono text-[#9f96b8]">
                    {preset.previewHighlights.join(' · ')}
                  </div>
                  <div className="text-[11px] text-[#857ca0]">
                    Requires: {preset.requiredCapabilities.join(', ')}
                  </div>
                  <div className="text-[11px] text-[#857ca0]">
                    Env: {preset.supportedEnvironment}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  className={`${isWideTail ? 'w-full md:w-auto md:min-w-[200px] shrink-0' : 'w-full'} rounded-lg px-4 py-2 text-xs font-medium cx-transition cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-violet-600/30 text-violet-100 border border-violet-400/50'
                      : 'bg-[#1c162e] text-[#ede9f6] border border-[rgba(196,181,253,0.14)] hover:bg-violet-600 hover:border-violet-500 hover:text-white'
                  }`}
                >
                  {isActive ? 'Active Preset' : `Apply ${preset.name}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

import { Info } from 'lucide-react';
import { FrameTimeGraph } from '../components/FrameTimeGraph';
import { SectionHeader, SliderField, ToggleSwitch } from '../components/UiPrimitives';
import type { CoolexcState, FrameTelemetry, PerformanceConfig, PerformanceProfile } from '../engine/types';

interface PerformanceViewProps {
  state: CoolexcState;
  telemetry: FrameTelemetry;
  onPerformanceChange: (patch: Partial<PerformanceConfig>) => void;
  onReducedMotionChange: (next: boolean) => void;
}

const PROFILES: Array<{
  id: PerformanceProfile;
  title: string;
  desc: string;
  detail: string;
}> = [
  {
    id: 'POTATO',
    title: 'POTATO',
    desc: 'Minimize optional COOLEXC interface overhead.',
    detail: '1× canvas DPR cap · 450ms telemetry publish interval · reduced transitions',
  },
  {
    id: 'BALANCED',
    title: 'BALANCED',
    desc: 'Normal interface updates and camera smoothing.',
    detail: 'Standard DPR · 240ms telemetry publish interval · balanced animations',
  },
  {
    id: 'QUALITY',
    title: 'QUALITY',
    desc: 'Higher-quality interface animations and smoothing.',
    detail: 'Full DPR up to 2× · 140ms telemetry publish interval · full easing',
  },
  {
    id: 'ADVANCED',
    title: 'ADVANCED',
    desc: 'User-configurable monitoring and diagnostics.',
    detail: 'Full DPR · 100ms telemetry publish interval · custom sample window',
  },
];

export function PerformanceView({
  state,
  telemetry,
  onPerformanceChange,
  onReducedMotionChange,
}: PerformanceViewProps) {
  const { performance, visuals } = state;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Performance Engine"
        description="Real-time frame-time telemetry measured directly via requestAnimationFrame. In Roblox Studio, PerformanceEngine.luau records real RunService.RenderStepped deltas."
      />

      {/* Profile Selector */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {PROFILES.map((p) => {
          const active = performance.profile === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                onPerformanceChange({ profile: p.id });
                if (p.id === 'POTATO') onReducedMotionChange(true);
              }}
              className={`rounded-xl border p-4 text-left cx-transition cursor-pointer ${
                active
                  ? 'border-violet-400/70 bg-violet-950/30'
                  : 'border-[rgba(196,181,253,0.11)] bg-[#100d19] hover:border-violet-400/35'
              }`}
            >
              <div className="font-mono text-xs font-semibold tracking-wider text-violet-300">
                {p.title}
              </div>
              <div className="mt-1.5 text-sm font-medium text-[#f5f3ff]">{p.desc}</div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-[#8d83a8]">{p.detail}</p>
            </button>
          );
        })}
      </div>

      {/* Live Metrics Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="cx-glass rounded-xl p-4">
          <div className="text-xs text-[#9f96b8]">Live FPS</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#f5f3ff]">
            {telemetry.fps}
          </div>
        </div>
        <div className="cx-glass rounded-xl p-4">
          <div className="text-xs text-[#9f96b8]">Current Frame</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#f5f3ff]">
            {telemetry.frameTimeMs.toFixed(1)}
            <span className="ml-1 text-xs font-normal text-[#9f96b8]">ms</span>
          </div>
        </div>
        <div className="cx-glass rounded-xl p-4">
          <div className="text-xs text-[#9f96b8]">Average</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#f5f3ff]">
            {telemetry.avgFrameTimeMs.toFixed(1)}
            <span className="ml-1 text-xs font-normal text-[#9f96b8]">ms</span>
          </div>
        </div>
        <div className="cx-glass rounded-xl p-4">
          <div className="text-xs text-[#9f96b8]">1% Low (Worst)</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#f5f3ff]">
            {telemetry.low1PercentMs.toFixed(1)}
            <span className="ml-1 text-xs font-normal text-[#9f96b8]">ms</span>
          </div>
        </div>
        <div className="cx-glass rounded-xl p-4 col-span-2 lg:col-span-1">
          <div className="text-xs text-[#9f96b8]">JS Heap Memory</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#f5f3ff]">
            {telemetry.memoryMb !== null ? `${telemetry.memoryMb} MB` : 'Unavailable'}
          </div>
          <div className="mt-0.5 text-[11px] text-[#857ca0]">
            {telemetry.memoryLimitMb ? `of ${telemetry.memoryLimitMb} MB` : 'Browser-restricted'}
          </div>
        </div>
      </div>

      {/* Frame Time Graph */}
      {performance.showFrameGraph && (
        <section className="cx-glass rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#f5f3ff]">Frame-Time Consistency Graph</h3>
              <p className="text-xs text-[#9f96b8]">
                Standard deviation jitter: <span className="font-mono tabular-nums">{telemetry.jitterMs.toFixed(2)} ms</span>
              </p>
            </div>
            <div className="text-xs text-[#9f96b8]">
              Target budget: <span className="font-mono tabular-nums text-violet-300">{(1000 / Math.max(30, performance.targetFpsHint)).toFixed(1)} ms ({performance.targetFpsHint} Hz)</span>
            </div>
          </div>
          <FrameTimeGraph telemetry={telemetry} targetFpsHint={performance.targetFpsHint} height={240} />
        </section>
      )}

      {/* Diagnostics Settings + Honest Frame Interpolation Note */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="cx-glass rounded-xl p-5 space-y-3 lg:col-span-6">
          <h3 className="text-sm font-semibold text-[#f5f3ff] border-b border-[rgba(196,181,253,0.1)] pb-2.5">
            Monitoring &amp; Smoothing Options
          </h3>
          <SliderField
            label="Sample Window Size"
            value={performance.sampleWindow}
            min={30}
            max={180}
            step={10}
            displayValue={`${performance.sampleWindow} frames`}
            onChange={(v) => onPerformanceChange({ sampleWindow: v })}
          />
          <SliderField
            label="Target Frame-Rate Reference"
            value={performance.targetFpsHint}
            min={30}
            max={144}
            step={6}
            displayValue={`${performance.targetFpsHint} FPS`}
            onChange={(v) => onPerformanceChange({ targetFpsHint: v })}
          />
          <div className="divide-y divide-[rgba(196,181,253,0.08)]">
            <ToggleSwitch
              checked={performance.showFrameGraph}
              onChange={(next) => onPerformanceChange({ showFrameGraph: next })}
              label="Show Frame-Time Graph"
              description="Renders live SVG frame delta history."
            />
            <ToggleSwitch
              checked={performance.cameraDeltaSmoothing}
              onChange={(next) => onPerformanceChange({ cameraDeltaSmoothing: next })}
              label="Delta-Aware Camera Smoothing"
              description="Scales exponential damping by real frame delta so feel stays consistent across refresh rates."
            />
            <ToggleSwitch
              checked={visuals.reducedMotion}
              onChange={onReducedMotionChange}
              label="Minimize UI Animations"
              description="Reduces CSS transition overhead across COOLEXC panels."
            />
          </div>
        </section>

        <section className="cx-glass rounded-xl p-5 space-y-3 lg:col-span-6">
          <div className="flex items-center gap-2 border-b border-[rgba(196,181,253,0.1)] pb-2.5">
            <Info className="h-4 w-4 text-violet-300 shrink-0" />
            <h3 className="text-sm font-semibold text-[#f5f3ff]">
              Frame Interpolation Investigation (Honest Findings)
            </h3>
          </div>
          <div className="space-y-3 text-xs leading-relaxed text-[#b9b0ce]">
            <p>
              <strong className="text-[#f5f3ff]">Not supported by Roblox Luau APIs:</strong> True GPU
              frame interpolation (synthesizing and inserting new rendered frames between engine frames
              to raise actual FPS) cannot be implemented through Luau, LocalScripts, or Studio plugins.
              Any tool claiming to double Roblox FPS purely via Luau scripting is inaccurate.
            </p>
            <p>
              <strong className="text-[#f5f3ff]">What COOLEXC implements instead:</strong>
            </p>
            <ul className="list-disc pl-4 space-y-1 text-[#a59cc0]">
              <li>Real <code className="font-mono text-violet-200">RunService.RenderStepped</code> frame-time profiling and 1% low stutter tracking.</li>
              <li>Frame-delta-aware camera angle and FOV smoothing (<code className="font-mono text-violet-200">1 - smoothing^(dt * 60)</code>) for smoother camera motion without injecting input latency.</li>
              <li>Low-overhead <code className="font-mono text-violet-200">POTATO</code> profile to trim optional HUD updates.</li>
              <li>Read-only memory usage reporting via <code className="font-mono text-violet-200">Stats:GetTotalMemoryUsageMb()</code> where Roblox exposes it (CPU time is not directly exposed to client Luau).</li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}

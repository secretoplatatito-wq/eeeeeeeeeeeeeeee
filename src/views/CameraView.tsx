import { Code2, RotateCcw } from 'lucide-react';
import { CameraViewport } from '../components/CameraViewport';
import { SectionHeader, SliderField, ToggleSwitch } from '../components/UiPrimitives';
import type { CameraConfig, CoolexcState } from '../engine/types';

interface CameraViewProps {
  state: CoolexcState;
  onCameraChange: (patch: Partial<CameraConfig>) => void;
  onResetCamera: () => void;
  onOpenCameraModule: () => void;
}

const CAMERA_QUICK_PRESETS: Array<{ label: string; fov: number; zoom: number; smoothing: number; scope: boolean }> = [
  { label: 'Default (70°)', fov: 70, zoom: 1.0, smoothing: 0.45, scope: false },
  { label: 'Wide (92°)', fov: 92, zoom: 1.0, smoothing: 0.6, scope: false },
  { label: 'Cinematic (78°)', fov: 78, zoom: 1.0, smoothing: 0.82, scope: false },
  { label: 'Scope (2.5×)', fov: 70, zoom: 2.5, smoothing: 0.68, scope: true },
];

export function CameraView({ state, onCameraChange, onResetCamera, onOpenCameraModule }: CameraViewProps) {
  const { camera, safety } = state;
  const effectiveFov = Math.max(safety.fovMinLimit, Math.min(safety.fovMaxLimit, camera.baseFov / Math.max(1, camera.zoomLevel)));
  const maxOffset = Math.min(8, safety.maxOffsetMagnitude);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Camera Customization"
        description="Interactive preview of personal FOV, zoom, smoothing, offset, and visual-only scope overlay. Zero aim assistance or player targeting."
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenCameraModule}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(196,181,253,0.16)] bg-[#161224] px-3 py-2 text-xs font-medium text-[#ede9f6] hover:border-violet-400/40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Code2 className="h-3.5 w-3.5 text-violet-300" />
              Luau Source
            </button>
            <button
              type="button"
              onClick={onResetCamera}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-violet-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Camera
            </button>
          </div>
        }
      />

      <CameraViewport
        camera={camera}
        input={state.input}
        visuals={state.visuals}
        performance={state.performance}
        onCameraChange={onCameraChange}
        onReset={onResetCamera}
      />

      <div className="flex flex-wrap items-center gap-2">
        {CAMERA_QUICK_PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() =>
              onCameraChange({
                baseFov: Math.min(safety.fovMaxLimit, Math.max(safety.fovMinLimit, p.fov)),
                fov: Math.min(safety.fovMaxLimit, Math.max(safety.fovMinLimit, p.fov)),
                zoomLevel: p.zoom,
                smoothing: p.smoothing,
                scopeEnabled: p.scope,
              })
            }
            className="rounded-lg border border-[rgba(196,181,253,0.14)] bg-[#141022] px-3 py-1.5 text-xs font-medium text-[#ded8ee] cx-transition hover:border-violet-400/50 hover:text-white cursor-pointer whitespace-nowrap"
          >
            {p.label}
          </button>
        ))}
        <span className="ml-auto font-mono text-xs tabular-nums text-[#9f96b8]">
          Effective FOV: {effectiveFov.toFixed(1)}° (limit {safety.fovMinLimit}–{safety.fovMaxLimit}°)
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Optics & Motion */}
        <section className="cx-glass rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#f5f3ff] border-b border-[rgba(196,181,253,0.1)] pb-2.5">
            Optics &amp; Smoothing
          </h3>
          <SliderField
            label="Base Field of View (FOV)"
            value={camera.baseFov}
            min={safety.fovMinLimit}
            max={safety.fovMaxLimit}
            step={1}
            displayValue={`${camera.baseFov}°`}
            onChange={(v) => onCameraChange({ baseFov: v, fov: v })}
          />
          <SliderField
            label="Zoom Level"
            value={camera.zoomLevel}
            min={1}
            max={6}
            step={0.1}
            displayValue={`${camera.zoomLevel.toFixed(1)}×`}
            onChange={(v) => onCameraChange({ zoomLevel: v })}
            hint="Hold your Zoom Modifier key (default J) and scroll over the preview."
          />
          <SliderField
            label="Camera Smoothing (Damping)"
            value={camera.smoothing}
            min={0}
            max={0.95}
            step={0.01}
            displayValue={camera.smoothing.toFixed(2)}
            onChange={(v) => onCameraChange({ smoothing: v })}
            hint="Uses frame-delta-aware exponential damping—no artificial latency."
          />
          <SliderField
            label="Mouse Sensitivity"
            value={camera.mouseSensitivity}
            min={0.1}
            max={3.5}
            step={0.05}
            displayValue={`${camera.mouseSensitivity.toFixed(2)}×`}
            onChange={(v) => onCameraChange({ mouseSensitivity: v })}
          />
          <SliderField
            label="Touch Sensitivity"
            value={camera.touchSensitivity}
            min={0.1}
            max={3.5}
            step={0.05}
            displayValue={`${camera.touchSensitivity.toFixed(2)}×`}
            onChange={(v) => onCameraChange({ touchSensitivity: v })}
          />
        </section>

        {/* Freecam, Offset & Scope */}
        <section className="cx-glass rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#f5f3ff] border-b border-[rgba(196,181,253,0.1)] pb-2.5">
            Freecam, Offset &amp; Scope Overlay
          </h3>
          <div className="divide-y divide-[rgba(196,181,253,0.08)]">
            <ToggleSwitch
              checked={camera.freecamEnabled}
              onChange={(next) => onCameraChange({ freecamEnabled: next })}
              label="Personal Freecam"
              description="Glide with your mapped movement keys (WASD / OJKL) in compatible environments."
            />
            <ToggleSwitch
              checked={camera.scopeEnabled}
              onChange={(next) => onCameraChange({ scopeEnabled: next })}
              label="Visual Scope Overlay"
              description="Personal reticle and vignette only. Contains zero target locking or aim assist."
            />
            <ToggleSwitch
              checked={camera.showHud}
              onChange={(next) => onCameraChange({ showHud: next })}
              label="Camera HUD Readout"
              description="Show live FOV, zoom factor, and orientation coordinates."
            />
            <ToggleSwitch
              checked={camera.invertY}
              onChange={(next) => onCameraChange({ invertY: next })}
              label="Invert Vertical Look"
              description="Reverses vertical pitch input during mouse/touch drag."
            />
          </div>

          <div className="pt-2 border-t border-[rgba(196,181,253,0.1)] space-y-2">
            <SliderField
              label="Freecam Travel Speed"
              value={camera.freecamSpeed}
              min={0.3}
              max={3.0}
              step={0.1}
              displayValue={`${camera.freecamSpeed.toFixed(1)}×`}
              onChange={(v) => onCameraChange({ freecamSpeed: v })}
            />
            <SliderField
              label="Offset X (Horizontal)"
              value={camera.offsetX}
              min={-maxOffset}
              max={maxOffset}
              step={0.25}
              displayValue={camera.offsetX.toFixed(2)}
              onChange={(v) => onCameraChange({ offsetX: v })}
            />
            <SliderField
              label="Offset Y (Vertical)"
              value={camera.offsetY}
              min={-Math.min(4, maxOffset)}
              max={maxOffset}
              step={0.25}
              displayValue={camera.offsetY.toFixed(2)}
              onChange={(v) => onCameraChange({ offsetY: v })}
            />
            <SliderField
              label="Offset Z (Depth)"
              value={camera.offsetZ}
              min={-maxOffset}
              max={maxOffset}
              step={0.25}
              displayValue={camera.offsetZ.toFixed(2)}
              onChange={(v) => onCameraChange({ offsetZ: v })}
            />
          </div>
        </section>
      </div>
    </div>
  );
}

import { RotateCcw } from 'lucide-react';
import { CameraViewport } from '../components/CameraViewport';
import { SectionHeader, SliderField, ToggleSwitch } from '../components/UiPrimitives';
import type {
  AccentTone,
  CameraConfig,
  CoolexcState,
  CrosshairStyle,
  TextScaleOption,
  VisualConfig,
} from '../engine/types';

interface VisualsViewProps {
  state: CoolexcState;
  onVisualsChange: (patch: Partial<VisualConfig>) => void;
  onCameraChange: (patch: Partial<CameraConfig>) => void;
  onResetVisuals: () => void;
  onResetCamera: () => void;
}

const CROSSHAIR_STYLES: Array<{ id: CrosshairStyle; label: string }> = [
  { id: 'off', label: 'Off' },
  { id: 'cross', label: 'Cross' },
  { id: 'dot', label: 'Dot' },
  { id: 'circle', label: 'Circle' },
  { id: 'brackets', label: 'Brackets' },
];

const CROSSHAIR_COLORS = ['#c4b5fd', '#ffffff', '#6ee7b7', '#fcd34d', '#93c5fd', '#fda4af'];

const ACCENT_TONES: Array<{ id: AccentTone; label: string; swatch: string }> = [
  { id: 'violet', label: 'Deep Violet', swatch: '#7c3aed' },
  { id: 'amethyst', label: 'Amethyst', swatch: '#9333ea' },
  { id: 'indigo', label: 'Indigo', swatch: '#6366f1' },
  { id: 'slate', label: 'Soft Iris', swatch: '#8b5cf6' },
];

export function VisualsView({
  state,
  onVisualsChange,
  onCameraChange,
  onResetVisuals,
  onResetCamera,
}: VisualsViewProps) {
  const { visuals, camera } = state;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Visual Customization"
        description="Customize your personal HUD, crosshair, visual-only scope overlay, interface scale, and typography. Never modifies shared game assets, maps, or other players."
        action={
          <button
            type="button"
            onClick={onResetVisuals}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(196,181,253,0.16)] bg-[#161224] px-3.5 py-2 text-xs font-medium text-[#ede9f6] hover:border-violet-400/50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 text-violet-300" />
            Revert Visuals
          </button>
        }
      />

      <CameraViewport
        camera={camera}
        input={state.input}
        visuals={visuals}
        performance={state.performance}
        onCameraChange={onCameraChange}
        onReset={onResetCamera}
        compact
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Crosshair Customization */}
        <section className="cx-glass rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#f5f3ff] border-b border-[rgba(196,181,253,0.1)] pb-2.5">
            Personal Crosshair
          </h3>
          <div className="flex flex-wrap gap-1.5 rounded-lg bg-[#0d0a16] p-1 border border-[rgba(196,181,253,0.08)]">
            {CROSSHAIR_STYLES.map((style) => (
              <button
                key={style.id}
                type="button"
                onClick={() => onVisualsChange({ crosshairStyle: style.id })}
                className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium cx-transition cursor-pointer whitespace-nowrap ${
                  visuals.crosshairStyle === style.id
                    ? 'bg-violet-600 text-white'
                    : 'text-[#a59cc0] hover:text-white'
                }`}
              >
                {style.label}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[#ede9f6]">Crosshair Color</div>
            <div className="flex flex-wrap items-center gap-2">
              {CROSSHAIR_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Select crosshair color ${hex}`}
                  onClick={() => onVisualsChange({ crosshairColor: hex })}
                  className={`h-7 w-7 rounded-full border-2 cursor-pointer cx-transition ${
                    visuals.crosshairColor.toLowerCase() === hex.toLowerCase()
                      ? 'border-white scale-110'
                      : 'border-transparent opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <SliderField
            label="Size"
            value={visuals.crosshairSize}
            min={3}
            max={24}
            step={1}
            displayValue={`${visuals.crosshairSize} px`}
            onChange={(v) => onVisualsChange({ crosshairSize: v })}
          />
          <SliderField
            label="Thickness"
            value={visuals.crosshairThickness}
            min={1}
            max={4}
            step={0.5}
            displayValue={`${visuals.crosshairThickness.toFixed(1)} px`}
            onChange={(v) => onVisualsChange({ crosshairThickness: v })}
          />
          <SliderField
            label="Center Gap"
            value={visuals.crosshairGap}
            min={0}
            max={14}
            step={1}
            displayValue={`${visuals.crosshairGap} px`}
            onChange={(v) => onVisualsChange({ crosshairGap: v })}
          />
          <SliderField
            label="Opacity"
            value={visuals.crosshairOpacity}
            min={0.1}
            max={1}
            step={0.05}
            displayValue={`${Math.round(visuals.crosshairOpacity * 100)}%`}
            onChange={(v) => onVisualsChange({ crosshairOpacity: v })}
          />
        </section>

        {/* Scope Overlay & Interface Scale */}
        <section className="cx-glass rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#f5f3ff] border-b border-[rgba(196,181,253,0.1)] pb-2.5">
            Scope Overlay &amp; HUD Appearance
          </h3>
          <div className="divide-y divide-[rgba(196,181,253,0.08)]">
            <ToggleSwitch
              checked={camera.scopeEnabled}
              onChange={(next) => onCameraChange({ scopeEnabled: next })}
              label="Enable Scope Reticle"
              description="Visual ScreenGui overlay only (excludes aim assist & targeting)."
            />
            <ToggleSwitch
              checked={visuals.hudVisible}
              onChange={(next) => onVisualsChange({ hudVisible: next })}
              label="Personal HUD Visibility"
              description="Shows FOV, zoom level, and orientation readouts on preview."
            />
            <ToggleSwitch
              checked={visuals.scopeShowMagnification}
              onChange={(next) => onVisualsChange({ scopeShowMagnification: next })}
              label="Magnification Readout"
              description="Displays current zoom factor below the scope reticle."
            />
          </div>

          <SliderField
            label="Scope Vignette Darkness"
            value={visuals.scopeVignette}
            min={0.15}
            max={0.98}
            step={0.02}
            displayValue={`${Math.round(visuals.scopeVignette * 100)}%`}
            onChange={(v) => onVisualsChange({ scopeVignette: v })}
          />
          <SliderField
            label="HUD Opacity"
            value={visuals.hudOpacity}
            min={0.2}
            max={1}
            step={0.05}
            displayValue={`${Math.round(visuals.hudOpacity * 100)}%`}
            onChange={(v) => onVisualsChange({ hudOpacity: v })}
          />
          <SliderField
            label="COOLEXC Interface Scale"
            value={visuals.uiScale}
            min={0.85}
            max={1.25}
            step={0.05}
            displayValue={`${Math.round(visuals.uiScale * 100)}%`}
            onChange={(v) => onVisualsChange({ uiScale: v })}
          />

          <div className="grid grid-cols-2 gap-4 pt-2 border-t border-[rgba(196,181,253,0.1)]">
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[#ede9f6]">Text Size</div>
              <div className="flex rounded-lg bg-[#0d0a16] p-1 border border-[rgba(196,181,253,0.08)]">
                {(['compact', 'default', 'large'] as TextScaleOption[]).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => onVisualsChange({ textSize: opt })}
                    className={`flex-1 rounded-md py-1 text-xs capitalize cx-transition cursor-pointer ${
                      visuals.textSize === opt ? 'bg-violet-600 text-white' : 'text-[#9f96b8] hover:text-white'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[#ede9f6]">Accent Tone</div>
              <div className="flex items-center gap-2 pt-1">
                {ACCENT_TONES.map((tone) => (
                  <button
                    key={tone.id}
                    type="button"
                    aria-label={`Set accent ${tone.label}`}
                    onClick={() => onVisualsChange({ accentTone: tone.id })}
                    className={`h-7 w-7 rounded-full border-2 cursor-pointer cx-transition ${
                      visuals.accentTone === tone.id ? 'border-white scale-110' : 'border-transparent opacity-80'
                    }`}
                    style={{ backgroundColor: tone.swatch }}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

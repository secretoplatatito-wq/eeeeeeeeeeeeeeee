import { useEffect, useState } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { SectionHeader, SliderField, ToggleSwitch } from '../components/UiPrimitives';
import {
  applyBindingMap,
  detectBindingConflicts,
  INPUT_PROFILE_PRESETS,
  normalizeKeyName,
  restoreDefaultBindings,
  toRobloxKeyCode,
} from '../engine/inputLogic';
import type { CoolexcState, InputActionId, InputConfig } from '../engine/types';

interface ControlsViewProps {
  state: CoolexcState;
  onInputChange: (patch: Partial<InputConfig>) => void;
}

export function ControlsView({ state, onInputChange }: ControlsViewProps) {
  const { input } = state;
  const [listeningAction, setListeningAction] = useState<InputActionId | null>(null);

  const conflicts = detectBindingConflicts(input.bindings);
  const conflictedActions = new Set<InputActionId>();
  for (const c of conflicts) {
    for (const a of c.actions) conflictedActions.add(a);
  }

  useEffect(() => {
    if (!listeningAction) return;

    const handleKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setListeningAction(null);
        return;
      }
      const normalized = normalizeKeyName(e.key);
      if (!normalized) return;
      const nextBindings = applyBindingMap(input.bindings, { [listeningAction]: normalized });
      onInputChange({ bindings: nextBindings, activeInputProfileName: 'Custom Layout' });
      setListeningAction(null);
    };

    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [listeningAction, input.bindings, onInputChange]);

  const applyPreset = (presetKey: string) => {
    const preset = INPUT_PROFILE_PRESETS[presetKey];
    if (!preset) return;
    onInputChange({
      bindings: applyBindingMap(input.bindings, preset.map),
      activeInputProfileName: preset.name,
    });
  };

  const handleRestoreDefaults = () => {
    setListeningAction(null);
    onInputChange({
      bindings: restoreDefaultBindings(input.bindings),
      activeInputProfileName: 'Default (WASD)',
    });
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Input Customization"
        description="Local key mapping with real-time conflict detection, accessibility profiles, and honest compatibility notes for game-controlled bindings."
        action={
          <button
            type="button"
            onClick={handleRestoreDefaults}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(196,181,253,0.16)] bg-[#161224] px-3.5 py-2 text-xs font-medium text-[#ede9f6] hover:border-violet-400/50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 text-violet-300" />
            Restore Defaults
          </button>
        }
      />

      {conflicts.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-400/35 bg-amber-950/25 p-4 text-sm text-amber-100"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <div className="space-y-1">
            <div className="font-semibold">
              {conflicts.length} keybinding conflict{conflicts.length === 1 ? '' : 's'} detected
            </div>
            <ul className="text-xs text-amber-200/90 space-y-0.5">
              {conflicts.map((c) => (
                <li key={c.key}>
                  Key <span className="font-mono font-semibold">{c.key}</span> is assigned to:{' '}
                  {c.labels.join(' and ')}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Quick Layout Presets */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(INPUT_PROFILE_PRESETS).map(([key, preset]) => {
          const isActive = input.activeInputProfileName === preset.name;
          return (
            <button
              key={key}
              type="button"
              onClick={() => applyPreset(key)}
              className={`rounded-xl border p-4 text-left cx-transition cursor-pointer ${
                isActive
                  ? 'border-violet-400/60 bg-violet-950/30'
                  : 'border-[rgba(196,181,253,0.11)] bg-[#100d19] hover:border-violet-400/35'
              }`}
            >
              <div className="text-sm font-semibold text-[#f5f3ff]">{preset.name}</div>
              <p className="mt-1 text-xs text-[#9f96b8] leading-relaxed">{preset.description}</p>
            </button>
          );
        })}
      </div>

      {/* Bindings Table */}
      <section className="cx-glass rounded-xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(196,181,253,0.1)] px-5 py-3.5">
          <div>
            <h3 className="text-sm font-semibold text-[#f5f3ff]">Active Key Bindings</h3>
            <p className="text-xs text-[#9f96b8]">
              Click any key button and press a new key. Press Esc to cancel.
            </p>
          </div>
          <div className="text-xs text-[#9f96b8]">Profile: {input.activeInputProfileName}</div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-[rgba(196,181,253,0.08)] text-xs text-[#9f96b8]">
              <tr>
                <th className="px-5 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Assigned Key</th>
                <th className="px-4 py-3 font-medium">Roblox Enum</th>
                <th className="px-5 py-3 font-medium">Compatibility</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(196,181,253,0.07)]">
              {input.bindings.map((binding) => {
                const isListening = listeningAction === binding.action;
                const isConflicted = conflictedActions.has(binding.action);
                return (
                  <tr key={binding.action} className="hover:bg-violet-500/[0.04]">
                    <td className="px-5 py-3 font-medium text-[#ede9f6]">{binding.label}</td>
                    <td className="px-4 py-3 text-xs text-[#9f96b8]">{binding.category}</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setListeningAction(isListening ? null : binding.action)}
                        aria-label={`Rebind ${binding.label}, currently ${binding.key}`}
                        className={`min-w-[92px] rounded-md border px-3 py-1.5 font-mono text-xs font-medium cx-transition cursor-pointer whitespace-nowrap ${
                          isListening
                            ? 'border-violet-400 bg-violet-600 text-white'
                            : isConflicted
                              ? 'border-amber-400/70 bg-amber-950/40 text-amber-200'
                              : 'border-[rgba(196,181,253,0.18)] bg-[#191428] text-[#f5f3ff] hover:border-violet-400/50'
                        }`}
                      >
                        {isListening ? 'Press key…' : binding.key}
                      </button>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#9f96b8]">
                      {toRobloxKeyCode(binding.key)}
                    </td>
                    <td className="px-5 py-3">
                      <div className="text-xs">
                        <span
                          className={
                            binding.compatibility === 'overrideable'
                              ? 'text-emerald-300'
                              : binding.compatibility === 'conditional'
                                ? 'text-amber-300'
                                : 'text-rose-300'
                          }
                        >
                          {binding.compatibility === 'overrideable'
                            ? 'Overrideable'
                            : binding.compatibility === 'conditional'
                              ? 'Conditional'
                              : 'Game-Controlled'}
                        </span>
                        <span className="ml-2 text-[#8a80a6]">{binding.compatibilityNote}</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Sensitivity & Display Options */}
      <section className="cx-glass rounded-xl p-5 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="space-y-3">
          <SliderField
            label="Scroll Wheel Zoom Step"
            value={input.wheelZoomStep}
            min={0.1}
            max={1.0}
            step={0.05}
            displayValue={`${input.wheelZoomStep.toFixed(2)}×`}
            onChange={(v) => onInputChange({ wheelZoomStep: v })}
          />
          <SliderField
            label="Touch Drag Multiplier"
            value={input.touchMultiplier}
            min={0.4}
            max={2.4}
            step={0.1}
            displayValue={`${input.touchMultiplier.toFixed(1)}×`}
            onChange={(v) => onInputChange({ touchMultiplier: v })}
          />
        </div>
        <div className="flex items-center">
          <div className="w-full">
            <ToggleSwitch
              checked={input.showKeyPrompts}
              onChange={(next) => onInputChange({ showKeyPrompts: next })}
              label="Show Key Prompts on Preview"
              description="Displays your active shortcut keys along the bottom edge of the Camera Viewport."
            />
          </div>
        </div>
      </section>
    </div>
  );
}

import React, { useRef, useState } from 'react';
import { Download, RotateCcw, Save, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { SectionHeader, SliderField, ToggleSwitch } from '../components/UiPrimitives';
import { downloadTextFile } from '../engine/luauModules';
import type {
  CapabilityGroup,
  CoolexcState,
  SafetyPolicy,
  SafetySnapshot,
  SavedProfile,
  ThemeTone,
} from '../engine/types';

interface SettingsViewProps {
  state: CoolexcState;
  profiles: SavedProfile[];
  snapshots: SafetySnapshot[];
  onSafetyChange: (patch: Partial<SafetyPolicy>) => void;
  onThemeToneChange: (tone: ThemeTone) => void;
  onSaveProfile: (name: string) => void;
  onLoadProfile: (profile: SavedProfile) => void;
  onDeleteProfile: (id: string) => void;
  onImportProfileJson: (jsonText: string) => boolean;
  onRestoreSnapshot: (snap: SafetySnapshot) => void;
  onRestoreAll: () => void;
}

const CAP_GROUPS: Array<{ id: CapabilityGroup; label: string; desc: string }> = [
  { id: 'CAMERA', label: 'CAMERA Capabilities', desc: 'Read camera, FOV adjustments, offset, smoothing, sensitivity.' },
  { id: 'INPUT', label: 'INPUT Capabilities', desc: 'Local key bindings, input display, wheel sensitivity, shortcuts.' },
  { id: 'GUI', label: 'GUI Capabilities', desc: 'ScreenGui overlays, HUD visibility, crosshair styling, UI scale.' },
  { id: 'PERFORMANCE', label: 'PERFORMANCE Capabilities', desc: 'FPS monitoring, frame-time graph, diagnostics, motion smoothing.' },
];

const LIMITATIONS_MATRIX = [
  { feature: 'Personal FOV, Zoom, Smoothing, Scope Reticle', studio: 'Supported', live: 'Only if experience allows', notes: 'Uses standard CurrentCamera & ScreenGui APIs.' },
  { feature: 'Custom Key Bindings (e.g. O/J/L/K)', studio: 'Supported', live: 'Conditional', notes: 'Experiences overriding PlayerModule may supersede remaps.' },
  { feature: 'Performance Profiling (FPS / Frame Time)', studio: 'Supported', live: 'Supported in own scripts', notes: 'Uses RunService.RenderStepped & Stats memory API.' },
  { feature: 'True GPU Frame Interpolation', studio: 'Unavailable', live: 'Unavailable', notes: 'Not possible in Luau; implemented camera smoothing instead.' },
  { feature: 'Windows .exe / Android .apk Compilation', studio: 'CI templates ready', live: 'N/A', notes: 'GitHub Actions YAML exported; web workspace does not compile native binaries.' },
  { feature: 'Arbitrary Injection / Aim Assist / Remote Abuse', studio: 'Blocked', live: 'Blocked', notes: 'Intentionally prohibited by COOLEXC permission engine.' },
];

export function SettingsView({
  state,
  profiles,
  snapshots,
  onSafetyChange,
  onThemeToneChange,
  onSaveProfile,
  onLoadProfile,
  onDeleteProfile,
  onImportProfileJson,
  onRestoreSnapshot,
  onRestoreAll,
}: SettingsViewProps) {
  const [newProfileName, setNewProfileName] = useState('');
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const importRef = useRef<HTMLInputElement | null>(null);

  const handleCreateProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newProfileName.trim();
    if (!trimmed) return;
    onSaveProfile(trimmed);
    setNewProfileName('');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const ok = onImportProfileJson(text);
    setImportNotice(ok ? `Imported profile from ${file.name}.` : 'Invalid profile JSON file.');
    e.target.value = '';
  };

  const toggleGroup = (group: CapabilityGroup, next: boolean) => {
    onSafetyChange({
      allowedGroups: {
        ...state.safety.allowedGroups,
        [group]: next,
      },
    });
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Settings & Safety Policy"
        description="Configure interface tone, manage saved profiles, enforce global capability restrictions, and restore previous snapshots."
        action={
          confirmReset ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg border border-[rgba(196,181,253,0.16)] px-3 py-2 text-xs text-[#ded8ee] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onRestoreAll();
                  setConfirmReset(false);
                }}
                className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-rose-500 cursor-pointer whitespace-nowrap"
              >
                Confirm Full Reset
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-950/25 px-3.5 py-2 text-xs font-medium text-rose-200 hover:bg-rose-900/40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset All Settings
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Global Permission Policy */}
        <section className="cx-glass rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 border-b border-[rgba(196,181,253,0.1)] pb-2.5">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-[#f5f3ff]">Safety &amp; Script Permissions</h3>
          </div>

          <div className="divide-y divide-[rgba(196,181,253,0.08)]">
            <ToggleSwitch
              checked={state.safety.strictMode}
              onChange={(next) => onSafetyChange({ strictMode: next })}
              label="Strict Capability Mode"
              description="Warn on scripts calling APIs without explicit @capability headers."
            />
            <ToggleSwitch
              checked={state.safety.requireExplicitGrant}
              onChange={(next) => onSafetyChange({ requireExplicitGrant: next })}
              label="Require Explicit User Grant"
              description="Block execution until every requested capability checkbox is approved."
            />
            {CAP_GROUPS.map((g) => (
              <ToggleSwitch
                key={g.id}
                checked={state.safety.allowedGroups[g.id]}
                onChange={(next) => toggleGroup(g.id, next)}
                label={g.label}
                description={g.desc}
              />
            ))}
          </div>

          <div className="border-t border-[rgba(196,181,253,0.1)] pt-3 space-y-2">
            <SliderField
              label="Minimum Allowed FOV"
              value={state.safety.fovMinLimit}
              min={15}
              max={60}
              step={1}
              displayValue={`${state.safety.fovMinLimit}°`}
              onChange={(v) => onSafetyChange({ fovMinLimit: Math.min(v, state.safety.fovMaxLimit - 10) })}
            />
            <SliderField
              label="Maximum Allowed FOV"
              value={state.safety.fovMaxLimit}
              min={75}
              max={120}
              step={1}
              displayValue={`${state.safety.fovMaxLimit}°`}
              onChange={(v) => onSafetyChange({ fovMaxLimit: Math.max(v, state.safety.fovMinLimit + 10) })}
            />
            <SliderField
              label="Maximum Camera Offset Magnitude"
              value={state.safety.maxOffsetMagnitude}
              min={2}
              max={20}
              step={1}
              displayValue={`${state.safety.maxOffsetMagnitude} studs`}
              onChange={(v) => onSafetyChange({ maxOffsetMagnitude: v })}
            />
          </div>
        </section>

        {/* Theme & Profiles */}
        <div className="space-y-6">
          <section className="cx-glass rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[#f5f3ff] border-b border-[rgba(196,181,253,0.1)] pb-2.5">
              Interface Surface Tone
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'obsidian', label: 'Obsidian', bg: '#08070d' },
                { id: 'midnight', label: 'Midnight', bg: '#050508' },
                { id: 'plum', label: 'Deep Plum', bg: '#0c0714' },
              ] as Array<{ id: ThemeTone; label: string; bg: string }>).map((tone) => (
                <button
                  key={tone.id}
                  type="button"
                  onClick={() => onThemeToneChange(tone.id)}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium cx-transition cursor-pointer ${
                    state.visuals.themeTone === tone.id
                      ? 'border-violet-400/70 bg-violet-950/30 text-white'
                      : 'border-[rgba(196,181,253,0.12)] bg-[#100d19] text-[#a59cc0] hover:text-white'
                  }`}
                >
                  <span
                    className="h-4 w-4 rounded-full border border-white/20 shrink-0"
                    style={{ backgroundColor: tone.bg }}
                  />
                  {tone.label}
                </button>
              ))}
            </div>
          </section>

          <section className="cx-glass rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[rgba(196,181,253,0.1)] pb-2.5">
              <h3 className="text-sm font-semibold text-[#f5f3ff]">Saved Profiles</h3>
              <div className="flex items-center gap-1.5">
                <input
                  ref={importRef}
                  type="file"
                  accept=".json"
                  onChange={handleImportJson}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => importRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-md border border-[rgba(196,181,253,0.14)] px-2.5 py-1 text-xs text-[#ded8ee] hover:border-violet-400/40 cursor-pointer"
                >
                  <Upload className="h-3 w-3" />
                  Import
                </button>
                <button
                  type="button"
                  onClick={() => downloadTextFile(`coolexc-${state.activeProfileName.toLowerCase().replace(/\s+/g, '-')}.json`, JSON.stringify(state, null, 2))}
                  className="inline-flex items-center gap-1 rounded-md border border-[rgba(196,181,253,0.14)] px-2.5 py-1 text-xs text-[#ded8ee] hover:border-violet-400/40 cursor-pointer"
                >
                  <Download className="h-3 w-3" />
                  Export
                </button>
              </div>
            </div>

            <form onSubmit={handleCreateProfile} className="flex gap-2">
              <input
                type="text"
                value={newProfileName}
                onChange={(e) => setNewProfileName(e.target.value)}
                placeholder="New profile name…"
                aria-label="New profile name"
                className="flex-1 rounded-lg border border-[rgba(196,181,253,0.14)] bg-[#0c0915] px-3 py-2 text-xs text-[#f5f3ff] placeholder:text-[#6f6688] focus:border-violet-400 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-violet-500 cursor-pointer whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                Save
              </button>
            </form>

            {importNotice && (
              <p className="text-xs text-violet-200">{importNotice}</p>
            )}

            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {profiles.map((prof) => (
                <div
                  key={prof.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[rgba(196,181,253,0.1)] bg-[#141022] px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium text-[#f5f3ff]">{prof.name}</div>
                    <div className="text-[11px] text-[#8a80a6]">{prof.updatedAt}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLoadProfile(prof)}
                      className="rounded-md bg-violet-600/25 px-2.5 py-1 text-xs text-violet-200 hover:bg-violet-600 hover:text-white cursor-pointer"
                    >
                      Load
                    </button>
                    {prof.id !== 'prof-default' && (
                      <button
                        type="button"
                        aria-label={`Delete profile ${prof.name}`}
                        onClick={() => onDeleteProfile(prof.id)}
                        className="p-1 text-[#8a80a6] hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="cx-glass rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#f5f3ff] border-b border-[rgba(196,181,253,0.1)] pb-2.5">
              Restoration Snapshots ({snapshots.length})
            </h3>
            {snapshots.length === 0 ? (
              <p className="text-xs text-[#8f86a8]">
                Snapshots are captured automatically before applying presets or running Luau scripts.
              </p>
            ) : (
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {snapshots.map((snap) => (
                  <div
                    key={snap.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[rgba(196,181,253,0.08)] bg-[#141022] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[#ede9f6]">{snap.label}</div>
                      <div className="font-mono text-[11px] text-[#8a80a6]">{snap.timestamp}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRestoreSnapshot(snap)}
                      className="rounded-md border border-[rgba(196,181,253,0.18)] px-2.5 py-1 text-xs text-violet-200 hover:border-violet-400 cursor-pointer shrink-0"
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Honest Compatibility & Technical Limitations */}
      <section className="cx-glass rounded-xl overflow-hidden">
        <div className="border-b border-[rgba(196,181,253,0.1)] px-5 py-4">
          <h3 className="text-sm font-semibold text-[#f5f3ff]">
            Honest Compatibility &amp; Technical Limitations
          </h3>
          <p className="mt-1 text-xs text-[#9f96b8]">
            COOLEXC does not claim arbitrary Roblox client injection or unsupported engine capabilities.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-[rgba(196,181,253,0.08)] text-[#9f96b8]">
              <tr>
                <th className="px-5 py-3 font-medium">Capability</th>
                <th className="px-4 py-3 font-medium">Roblox Studio</th>
                <th className="px-4 py-3 font-medium">Live Experiences</th>
                <th className="px-5 py-3 font-medium">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(196,181,253,0.07)]">
              {LIMITATIONS_MATRIX.map((row) => (
                <tr key={row.feature}>
                  <td className="px-5 py-3 font-medium text-[#ede9f6]">{row.feature}</td>
                  <td className="px-4 py-3 text-emerald-300">{row.studio}</td>
                  <td className="px-4 py-3 text-[#b9b0ce]">{row.live}</td>
                  <td className="px-5 py-3 text-[#9f96b8]">{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

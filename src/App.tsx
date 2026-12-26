import { useEffect, useState } from 'react';
import {
  Activity,
  Camera,
  Code2,
  Eye,
  Home,
  Keyboard,
  RotateCcw,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { DEFAULT_KEY_BINDINGS } from './engine/inputLogic';
import type { SandboxRunResult } from './engine/luauSandbox';
import {
  createDefaultProfiles,
  createDefaultState,
  createSnapshot,
  INITIAL_SCRIPT_TABS,
  loadFromStorage,
  saveToStorage,
  STORAGE_KEYS,
} from './engine/storage';
import type {
  CameraConfig,
  ConsoleEntry,
  CoolexcState,
  ExecutionRecord,
  InputConfig,
  ModuleToggleState,
  NavSection,
  PerformanceConfig,
  PresetDefinition,
  SafetyPolicy,
  SafetySnapshot,
  SavedProfile,
  ScriptTab,
  ThemeTone,
  VisualConfig,
} from './engine/types';
import { useFrameTelemetry } from './hooks/useFrameTelemetry';
import { CameraView } from './views/CameraView';
import { ControlsView } from './views/ControlsView';
import { HomeView } from './views/HomeView';
import { PerformanceView } from './views/PerformanceView';
import { ScriptEditorView } from './views/ScriptEditorView';
import { SettingsView } from './views/SettingsView';
import { VisualsView } from './views/VisualsView';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof Home;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'camera', label: 'Camera', icon: Camera },
  { id: 'controls', label: 'Controls', icon: Keyboard },
  { id: 'visuals', label: 'Visuals', icon: Eye },
  { id: 'performance', label: 'Performance', icon: Activity },
  { id: 'editor', label: 'Script Editor', icon: Code2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export default function App() {
  const [section, setSection] = useState<NavSection>('home');
  const [editorSubView, setEditorSubView] = useState<'editor' | 'modules' | 'reference'>('editor');

  const [state, setState] = useState<CoolexcState>(() =>
    loadFromStorage<CoolexcState>(STORAGE_KEYS.state, createDefaultState())
  );
  const [profiles, setProfiles] = useState<SavedProfile[]>(() =>
    loadFromStorage<SavedProfile[]>(STORAGE_KEYS.profiles, createDefaultProfiles(createDefaultState()))
  );
  const [snapshots, setSnapshots] = useState<SafetySnapshot[]>(() =>
    loadFromStorage<SafetySnapshot[]>(STORAGE_KEYS.snapshots, [])
  );
  const [tabs, setTabs] = useState<ScriptTab[]>(() =>
    loadFromStorage<ScriptTab[]>(STORAGE_KEYS.scripts, INITIAL_SCRIPT_TABS)
  );
  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0]?.id ?? INITIAL_SCRIPT_TABS[0].id);
  const [consoleEntries, setConsoleEntries] = useState<ConsoleEntry[]>([]);
  const [history, setHistory] = useState<ExecutionRecord[]>(() =>
    loadFromStorage<ExecutionRecord[]>(STORAGE_KEYS.history, [])
  );
  const [lastRollbackState, setLastRollbackState] = useState<CoolexcState | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const telemetry = useFrameTelemetry(state.performance, state.modules.performance);

  // Sync visual tokens to document root
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.accent = state.visuals.accentTone;
    root.dataset.themeTone = state.visuals.themeTone;
    root.style.setProperty('--cx-ui-scale', String(state.visuals.uiScale));
    const basePx =
      state.visuals.textSize === 'compact'
        ? 13
        : state.visuals.textSize === 'large'
          ? 15.5
          : 14;
    root.style.setProperty('--cx-font-size', `${(basePx * state.visuals.uiScale).toFixed(2)}px`);
    root.style.setProperty(
      '--cx-anim-duration',
      state.visuals.reducedMotion || state.performance.profile === 'POTATO' ? '0ms' : '180ms'
    );
  }, [state.visuals.accentTone, state.visuals.themeTone, state.visuals.uiScale, state.visuals.textSize, state.visuals.reducedMotion, state.performance.profile]);

  // Persist workspace changes
  useEffect(() => {
    saveToStorage(STORAGE_KEYS.state, state);
  }, [state]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.profiles, profiles);
  }, [profiles]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.snapshots, snapshots);
  }, [snapshots]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.scripts, tabs);
  }, [tabs]);

  useEffect(() => {
    saveToStorage(STORAGE_KEYS.history, history);
  }, [history]);

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => {
      setNotice((curr) => (curr === message ? null : curr));
    }, 2800);
  };

  const captureSnapshot = (label: string, sourceState: CoolexcState) => {
    const snap = createSnapshot(label, sourceState);
    setSnapshots((prev) => [snap, ...prev].slice(0, 12));
  };

  const handleCameraChange = (patch: Partial<CameraConfig>) => {
    setState((prev) => ({
      ...prev,
      camera: { ...prev.camera, ...patch },
      activePresetId: null,
    }));
  };

  const handleResetCamera = () => {
    const def = createDefaultState().camera;
    setState((prev) => ({ ...prev, camera: def, activePresetId: null }));
    showNotice('Camera reset to baseline.');
  };

  const handleInputChange = (patch: Partial<InputConfig>) => {
    setState((prev) => ({
      ...prev,
      input: { ...prev.input, ...patch },
      activePresetId: null,
    }));
  };

  const handleVisualsChange = (patch: Partial<VisualConfig>) => {
    setState((prev) => ({
      ...prev,
      visuals: { ...prev.visuals, ...patch },
      activePresetId: null,
    }));
  };

  const handleResetVisuals = () => {
    const def = createDefaultState().visuals;
    setState((prev) => ({
      ...prev,
      visuals: def,
      camera: { ...prev.camera, scopeEnabled: false, showHud: true },
    }));
    showNotice('Visual overlays reverted to defaults.');
  };

  const handlePerformanceChange = (patch: Partial<PerformanceConfig>) => {
    setState((prev) => ({
      ...prev,
      performance: { ...prev.performance, ...patch },
    }));
  };

  const handleSafetyChange = (patch: Partial<SafetyPolicy>) => {
    setState((prev) => ({
      ...prev,
      safety: { ...prev.safety, ...patch },
    }));
  };

  const handleToggleModule = (key: keyof ModuleToggleState, next: boolean) => {
    setState((prev) => ({
      ...prev,
      modules: { ...prev.modules, [key]: next },
    }));
  };

  const handleApplyPreset = (preset: PresetDefinition) => {
    captureSnapshot(`Before ${preset.name}`, state);
    setState((prev) => {
      const diff = preset.apply(prev);
      return {
        ...prev,
        ...diff,
        camera: diff.camera ?? prev.camera,
        input: diff.input ?? prev.input,
        visuals: diff.visuals ?? prev.visuals,
        performance: diff.performance ?? prev.performance,
      };
    });
    showNotice(`Applied preset: ${preset.name} (snapshot saved).`);
  };

  const handleExecuteScript = (result: SandboxRunResult, scriptName: string) => {
    setConsoleEntries((prev) => [...prev, ...result.output].slice(-120));
    const rec: ExecutionRecord = {
      id: `exec-${Date.now()}`,
      scriptName,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      status: result.status,
      capabilitiesUsed: result.capabilitiesUsed,
      mutations: result.mutations,
      summary: result.summary,
    };
    setHistory((prev) => [rec, ...prev].slice(0, 40));

    if (result.status === 'success') {
      captureSnapshot(`Before script ${scriptName}`, result.previousState);
      setLastRollbackState(result.previousState);
      setState(result.nextState);
      showNotice(`Executed ${scriptName}.`);
    } else {
      showNotice(`Blocked ${scriptName}: check validation diagnostics.`);
    }
  };

  const handleRollbackLast = () => {
    if (!lastRollbackState) return;
    setState(lastRollbackState);
    setLastRollbackState(null);
    showNotice('Rolled back last script execution.');
  };

  const handleSaveProfile = (name: string) => {
    const entry: SavedProfile = {
      id: `prof-${Date.now()}`,
      name,
      updatedAt: new Date().toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
      snapshot: JSON.parse(JSON.stringify({ ...state, activeProfileName: name })) as CoolexcState,
    };
    setProfiles((prev) => [entry, ...prev]);
    setState((prev) => ({ ...prev, activeProfileName: name }));
    showNotice(`Saved profile "${name}".`);
  };

  const handleLoadProfile = (profile: SavedProfile) => {
    captureSnapshot(`Before loading ${profile.name}`, state);
    setState({ ...profile.snapshot, activeProfileName: profile.name });
    showNotice(`Loaded profile "${profile.name}".`);
  };

  const handleDeleteProfile = (id: string) => {
    setProfiles((prev) => prev.filter((p) => p.id !== id));
    showNotice('Deleted profile.');
  };

  const handleImportProfileJson = (jsonText: string): boolean => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<CoolexcState>;
      if (!parsed.camera || !parsed.input || !parsed.visuals || !parsed.safety) return false;
      const def = createDefaultState();
      const merged: CoolexcState = {
        ...def,
        ...parsed,
        camera: { ...def.camera, ...parsed.camera },
        input: {
          ...def.input,
          ...parsed.input,
          bindings: Array.isArray(parsed.input.bindings) && parsed.input.bindings.length > 0
            ? parsed.input.bindings
            : DEFAULT_KEY_BINDINGS,
        },
        visuals: { ...def.visuals, ...parsed.visuals },
        performance: { ...def.performance, ...parsed.performance },
        safety: {
          ...def.safety,
          ...parsed.safety,
          allowedGroups: { ...def.safety.allowedGroups, ...(parsed.safety.allowedGroups ?? {}) },
        },
      };
      captureSnapshot('Before profile import', state);
      setState(merged);
      showNotice(`Imported profile "${merged.activeProfileName}".`);
      return true;
    } catch {
      return false;
    }
  };

  const handleRestoreSnapshot = (snap: SafetySnapshot) => {
    setState(JSON.parse(JSON.stringify(snap.state)) as CoolexcState);
    showNotice(`Restored snapshot: ${snap.label}.`);
  };

  const handleRestoreAll = () => {
    captureSnapshot('Before full reset', state);
    setState(createDefaultState());
    setLastRollbackState(null);
    showNotice('All COOLEXC settings restored to baseline defaults.');
  };

  const handleOpenCameraModule = () => {
    setEditorSubView('modules');
    setSection('editor');
  };

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === section)?.label ?? 'Home';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r border-[rgba(196,181,253,0.1)] bg-[#0c0914]/90 backdrop-blur-md">
        <div className="flex h-16 items-center px-6 border-b border-[rgba(196,181,253,0.09)]">
          <span
            className="text-lg font-bold tracking-tight text-[#f5f3ff] whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            COOLEXC
          </span>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'editor') setEditorSubView('editor');
                  setSection(item.id);
                }}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium cx-transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-violet-600/22 text-white border border-violet-400/35'
                    : 'border border-transparent text-[#9f96b8] hover:bg-violet-500/8 hover:text-[#ede9f6]'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-violet-300' : 'text-[#7e7599]'}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[rgba(196,181,253,0.09)] p-4 space-y-2 text-xs">
          <div className="flex items-center gap-2 text-emerald-300 font-medium">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            Non-destructive mode
          </div>
          <p className="text-[11px] leading-relaxed text-[#857ca0]">
            Compatible with Roblox Studio plugins and controlled LocalScript environments.
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar (Strict concise single-row header) */}
        <header className="sticky top-0 z-30 flex h-14 lg:h-16 items-center justify-between gap-4 border-b border-[rgba(196,181,253,0.1)] bg-[#08070d]/85 px-4 lg:px-8 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="text-base font-bold tracking-tight text-[#f5f3ff] lg:hidden whitespace-nowrap shrink-0"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              COOLEXC
            </span>
            <span className="hidden lg:inline text-sm text-[#8a80a6] whitespace-nowrap">
              COOLEXC
            </span>
            <span className="text-[#4a4263]" aria-hidden="true">/</span>
            <span className="truncate text-sm font-medium text-[#ede9f6] whitespace-nowrap">
              {activeNavLabel}
            </span>
          </div>

          <button
            type="button"
            onClick={handleRestoreAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(196,181,253,0.16)] bg-[#141022] px-3 py-1.5 text-xs font-medium text-[#ede9f6] hover:border-violet-400/50 hover:text-white cx-transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5 text-violet-300" />
            Restore
          </button>
        </header>

        {/* Mobile Scrollable Navigation Bar */}
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden flex items-center gap-1 overflow-x-auto no-scrollbar border-b border-[rgba(196,181,253,0.09)] bg-[#0c0914] px-3 py-2"
        >
          {NAV_ITEMS.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'editor') setEditorSubView('editor');
                  setSection(item.id);
                }}
                aria-current={active ? 'page' : undefined}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-violet-600 text-white' : 'text-[#a59cc0] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Transient Action Notice */}
        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="mx-4 mt-4 lg:mx-8 rounded-lg border border-violet-400/35 bg-violet-950/45 px-4 py-2 text-xs text-violet-100"
          >
            {notice}
          </div>
        )}

        {/* Active View */}
        <main className="flex-1 px-4 py-6 lg:px-8 lg:py-8 max-w-[1260px] w-full mx-auto">
          {section === 'home' && (
            <HomeView
              state={state}
              telemetry={telemetry}
              snapshotCount={snapshots.length}
              onNavigate={setSection}
              onApplyPreset={handleApplyPreset}
              onToggleModule={handleToggleModule}
            />
          )}

          {section === 'camera' && (
            <CameraView
              state={state}
              onCameraChange={handleCameraChange}
              onResetCamera={handleResetCamera}
              onOpenCameraModule={handleOpenCameraModule}
            />
          )}

          {section === 'controls' && (
            <ControlsView state={state} onInputChange={handleInputChange} />
          )}

          {section === 'visuals' && (
            <VisualsView
              state={state}
              onVisualsChange={handleVisualsChange}
              onCameraChange={handleCameraChange}
              onResetVisuals={handleResetVisuals}
              onResetCamera={handleResetCamera}
            />
          )}

          {section === 'performance' && (
            <PerformanceView
              state={state}
              telemetry={telemetry}
              onPerformanceChange={handlePerformanceChange}
              onReducedMotionChange={(next) => handleVisualsChange({ reducedMotion: next })}
            />
          )}

          {section === 'editor' && (
            <ScriptEditorView
              key={editorSubView}
              state={state}
              tabs={tabs}
              activeTabId={activeTabId}
              consoleEntries={consoleEntries}
              history={history}
              canRollback={lastRollbackState !== null}
              onSelectTab={setActiveTabId}
              onUpdateTabs={(next, nextActiveId) => {
                setTabs(next);
                if (nextActiveId) setActiveTabId(nextActiveId);
              }}
              onExecute={handleExecuteScript}
              onRollback={handleRollbackLast}
              onClearConsole={() => setConsoleEntries([])}
              initialSubView={editorSubView}
            />
          )}

          {section === 'settings' && (
            <SettingsView
              state={state}
              profiles={profiles}
              snapshots={snapshots}
              onSafetyChange={handleSafetyChange}
              onThemeToneChange={(tone: ThemeTone) => handleVisualsChange({ themeTone: tone })}
              onSaveProfile={handleSaveProfile}
              onLoadProfile={handleLoadProfile}
              onDeleteProfile={handleDeleteProfile}
              onImportProfileJson={handleImportProfileJson}
              onRestoreSnapshot={handleRestoreSnapshot}
              onRestoreAll={handleRestoreAll}
            />
          )}
        </main>
      </div>
    </div>
  );
}

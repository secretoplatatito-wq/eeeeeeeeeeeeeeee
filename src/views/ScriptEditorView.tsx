import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  FilePlus2,
  History,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { SectionHeader } from '../components/UiPrimitives';
import {
  downloadTextFile,
  EXPORTABLE_ARTIFACTS,
  REFERENCE_SCRIPT_AUDIT,
} from '../engine/luauModules';
import { executeControlledScript, LUAU_AUTOCOMPLETE_ITEMS } from '../engine/luauSandbox';
import { tokenizeLuauLine, validateScriptSecurity } from '../engine/permissions';
import type {
  AllowedCapability,
  ConsoleEntry,
  CoolexcState,
  ExecutionRecord,
  ScriptTab,
} from '../engine/types';

interface ScriptEditorViewProps {
  state: CoolexcState;
  tabs: ScriptTab[];
  activeTabId: string;
  consoleEntries: ConsoleEntry[];
  history: ExecutionRecord[];
  canRollback: boolean;
  onSelectTab: (id: string) => void;
  onUpdateTabs: (next: ScriptTab[], nextActiveId?: string) => void;
  onExecute: (result: ReturnType<typeof executeControlledScript>, scriptName: string) => void;
  onRollback: () => void;
  onClearConsole: () => void;
  initialSubView?: 'editor' | 'modules' | 'reference';
}

const TOKEN_COLORS: Record<string, string> = {
  plain: 'text-[#e8e3f5]',
  keyword: 'text-violet-300 font-medium',
  string: 'text-emerald-300',
  comment: 'text-[#6f6688] italic',
  directive: 'text-sky-300 font-medium',
  number: 'text-amber-300',
  api: 'text-fuchsia-300',
};

export function ScriptEditorView({
  state,
  tabs,
  activeTabId,
  consoleEntries,
  history,
  canRollback,
  onSelectTab,
  onUpdateTabs,
  onExecute,
  onRollback,
  onClearConsole,
  initialSubView = 'editor',
}: ScriptEditorViewProps) {
  const [subView, setSubView] = useState<'editor' | 'modules' | 'reference'>(initialSubView);
  const [consoleTab, setConsoleTab] = useState<'output' | 'errors' | 'history'>('output');
  const [showAutocomplete, setShowAutocomplete] = useState(false);
  const [selectedArtifactId, setSelectedArtifactId] = useState(EXPORTABLE_ARTIFACTS[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [execStatus, setExecStatus] = useState<'idle' | 'success' | 'rejected' | 'error'>('idle');

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const preRef = useRef<HTMLPreElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];

  const validation = useMemo(
    () => validateScriptSecurity(activeTab?.code ?? '', state.safety),
    [activeTab?.code, state.safety]
  );

  const errorEntries = consoleEntries.filter((e) => e.level === 'error' || e.level === 'warn');

  const highlightedLines = useMemo(() => {
    const lines = (activeTab?.code ?? '').split('\n');
    return lines.map((line) => tokenizeLuauLine(line));
  }, [activeTab?.code]);

  const handleCodeChange = (nextCode: string) => {
    onUpdateTabs(
      tabs.map((t) => (t.id === activeTab.id ? { ...t, code: nextCode } : t))
    );
  };

  const handleToggleGrant = (cap: AllowedCapability) => {
    const exists = activeTab.grantedCapabilities.includes(cap);
    const nextGrants = exists
      ? activeTab.grantedCapabilities.filter((c) => c !== cap)
      : [...activeTab.grantedCapabilities, cap];
    onUpdateTabs(
      tabs.map((t) => (t.id === activeTab.id ? { ...t, grantedCapabilities: nextGrants } : t))
    );
  };

  const handleNewTab = () => {
    const index = tabs.length + 1;
    const newTab: ScriptTab = {
      id: `tab-${Date.now()}`,
      name: `utility_${index}.luau`,
      grantedCapabilities: ['CAMERA.FOV'],
      code: `-- @capability CAMERA.FOV\n\ncamera.SetFov(75)\nprint("Ready.")\n`,
    };
    onUpdateTabs([...tabs, newTab], newTab.id);
    setSubView('editor');
  };

  const handleCloseTab = (id: string) => {
    if (tabs.length <= 1) return;
    const next = tabs.filter((t) => t.id !== id);
    const nextActive = activeTabId === id ? next[0].id : activeTabId;
    onUpdateTabs(next, nextActive);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const content = await file.text();
    const newTab: ScriptTab = {
      id: `tab-import-${Date.now()}`,
      name: file.name,
      grantedCapabilities: [],
      code: content,
    };
    onUpdateTabs([...tabs, newTab], newTab.id);
    e.target.value = '';
  };

  const handleExportActive = () => {
    if (!activeTab) return;
    downloadTextFile(activeTab.name, activeTab.code);
  };

  const handleInsertSnippet = (insertText: string) => {
    const el = textareaRef.current;
    if (!el) {
      handleCodeChange(`${activeTab.code}\n${insertText}`);
      setShowAutocomplete(false);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const next = activeTab.code.slice(0, start) + insertText + activeTab.code.slice(end);
    handleCodeChange(next);
    setShowAutocomplete(false);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + insertText.length, start + insertText.length);
    });
  };

  const handleRun = () => {
    if (!activeTab) return;
    const result = executeControlledScript(
      activeTab.name,
      activeTab.code,
      state,
      activeTab.grantedCapabilities
    );
    setExecStatus(result.status);
    onExecute(result, activeTab.name);
    if (result.status !== 'success') setConsoleTab('errors');
    else setConsoleTab('output');
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleScrollSync = () => {
    if (!textareaRef.current || !preRef.current) return;
    preRef.current.scrollTop = textareaRef.current.scrollTop;
    preRef.current.scrollLeft = textareaRef.current.scrollLeft;
  };

  const selectedArtifact =
    EXPORTABLE_ARTIFACTS.find((a) => a.id === selectedArtifactId) ?? EXPORTABLE_ARTIFACTS[0];
  const artifactContent = selectedArtifact.generate(state);

  const missingGrants = validation.requiredAllowedCapabilities.filter(
    (c) => !activeTab.grantedCapabilities.includes(c)
  );

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Controlled Luau Environment"
        description="Syntax validation, capability-based permissions, safe sandboxed execution, and exportable Roblox Studio modules."
        action={
          <div className="flex rounded-lg bg-[#100d19] p-1 border border-[rgba(196,181,253,0.12)]">
            {([
              ['editor', 'Script Editor'],
              ['modules', 'Export Modules'],
              ['reference', 'Reference Audit'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSubView(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium cx-transition cursor-pointer whitespace-nowrap ${
                  subView === key ? 'bg-violet-600 text-white' : 'text-[#9f96b8] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />

      {subView === 'editor' && activeTab && (
        <div className="space-y-4">
          {/* Toolbar & Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {tabs.map((tab) => {
                const isSelected = tab.id === activeTab.id;
                return (
                  <div
                    key={tab.id}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs ${
                      isSelected
                        ? 'border-violet-400/60 bg-violet-950/35 text-white'
                        : 'border-[rgba(196,181,253,0.1)] bg-[#100d19] text-[#a59cc0]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectTab(tab.id)}
                      className="font-mono whitespace-nowrap cursor-pointer hover:text-white"
                    >
                      {tab.name}
                    </button>
                    {tabs.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Close ${tab.name}`}
                        onClick={() => handleCloseTab(tab.id)}
                        className="text-[#7c7397] hover:text-white cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                );
              })}
              <button
                type="button"
                onClick={handleNewTab}
                aria-label="New script tab"
                className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[rgba(196,181,253,0.22)] px-2.5 py-1.5 text-xs text-[#9f96b8] hover:border-violet-400/60 hover:text-white cursor-pointer"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                New
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".luau,.lua,.txt"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(196,181,253,0.14)] bg-[#141022] px-2.5 py-1.5 text-xs text-[#ded8ee] hover:border-violet-400/40 cursor-pointer whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                Import
              </button>
              <button
                type="button"
                onClick={handleExportActive}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(196,181,253,0.14)] bg-[#141022] px-2.5 py-1.5 text-xs text-[#ded8ee] hover:border-violet-400/40 cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Export
              </button>
              <button
                type="button"
                onClick={() => setShowAutocomplete((s) => !s)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(196,181,253,0.14)] bg-[#141022] px-2.5 py-1.5 text-xs text-[#ded8ee] hover:border-violet-400/40 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5 text-violet-300" />
                API Hints
              </button>
              {canRollback && (
                <button
                  type="button"
                  onClick={onRollback}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(196,181,253,0.16)] bg-[#161224] px-2.5 py-1.5 text-xs text-amber-200 hover:border-amber-400/50 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Rollback Last
                </button>
              )}
              <button
                type="button"
                onClick={handleRun}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-violet-500 cursor-pointer whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" />
                Validate &amp; Run
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Code Editor Pane */}
            <div className="relative cx-panel rounded-xl overflow-hidden lg:col-span-8 flex flex-col">
              <div className="flex items-center justify-between border-b border-[rgba(196,181,253,0.09)] px-4 py-2 text-[11px] text-[#9f96b8]">
                <span className="font-mono">{activeTab.name}</span>
                <span
                  className={
                    execStatus === 'success'
                      ? 'text-emerald-300'
                      : execStatus === 'rejected' || execStatus === 'error'
                        ? 'text-rose-300'
                        : 'text-[#9f96b8]'
                  }
                >
                  {execStatus === 'idle'
                    ? 'Ready'
                    : execStatus === 'success'
                      ? 'Last run: Executed'
                      : execStatus === 'rejected'
                        ? 'Last run: Rejected by Policy'
                        : 'Last run: Runtime Error'}
                </span>
              </div>

              <div className="relative h-[396px] w-full bg-[#090710] font-mono text-[13px] leading-6">
                {/* Syntax highlight underlay */}
                <pre
                  ref={preRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre p-4 pb-6 m-0"
                >
                  {highlightedLines.map((lineTokens, idx) => (
                    <div key={idx} className="min-h-[24px]">
                      {lineTokens.length === 0 ? (
                        ' '
                      ) : (
                        lineTokens.map((tok, tIdx) => (
                          <span key={tIdx} className={TOKEN_COLORS[tok.kind]}>
                            {tok.text}
                          </span>
                        ))
                      )}
                    </div>
                  ))}
                </pre>

                {/* Editable transparent textarea */}
                <textarea
                  ref={textareaRef}
                  value={activeTab.code}
                  onChange={(e) => handleCodeChange(e.target.value)}
                  onScroll={handleScrollSync}
                  onKeyDown={(e) => {
                    if (e.key === 'Tab') {
                      e.preventDefault();
                      handleInsertSnippet('  ');
                    } else if ((e.ctrlKey || e.metaKey) && e.key === ' ') {
                      e.preventDefault();
                      setShowAutocomplete(true);
                    }
                  }}
                  spellCheck={false}
                  aria-label="Luau script editor"
                  className="relative z-10 h-full w-full resize-none overflow-auto whitespace-pre bg-transparent p-4 pb-6 text-transparent caret-violet-300 focus:outline-none selection:bg-violet-600/35"
                />

                {/* Autocomplete Picker */}
                {showAutocomplete && (
                  <div className="absolute right-3 top-3 z-20 max-h-64 w-72 overflow-y-auto rounded-lg border border-[rgba(196,181,253,0.22)] bg-[#141022]/95 p-1.5 shadow-xl backdrop-blur-md">
                    <div className="flex items-center justify-between px-2 py-1 text-[11px] text-[#9f96b8]">
                      <span>COOLEXC API Suggestions</span>
                      <button
                        type="button"
                        onClick={() => setShowAutocomplete(false)}
                        className="text-[#9f96b8] hover:text-white cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                    {LUAU_AUTOCOMPLETE_ITEMS.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => handleInsertSnippet(item.insertText)}
                        className="w-full rounded-md px-2 py-1.5 text-left hover:bg-violet-600/25 cursor-pointer"
                      >
                        <div className="font-mono text-xs text-violet-200">{item.label}</div>
                        <div className="text-[11px] text-[#9f96b8]">{item.detail}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Security Validator & Capability Grants */}
            <aside className="cx-glass rounded-xl p-4 lg:col-span-4 space-y-4">
              <div className="flex items-center justify-between border-b border-[rgba(196,181,253,0.1)] pb-2.5">
                <h3 className="text-sm font-semibold text-[#f5f3ff]">Permission Inspector</h3>
                {validation.valid ? (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Validated
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs text-rose-300">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Blocked
                  </span>
                )}
              </div>

              {/* Explicit Capability Grants */}
              <div className="space-y-2">
                <div className="text-xs font-medium text-[#ede9f6]">
                  Requested Capabilities
                </div>
                {validation.requiredAllowedCapabilities.length === 0 ? (
                  <p className="text-xs text-[#8f86a8]">No mutable capabilities requested.</p>
                ) : (
                  <div className="space-y-1.5">
                    {validation.requiredAllowedCapabilities.map((cap) => {
                      const granted = activeTab.grantedCapabilities.includes(cap);
                      return (
                        <label
                          key={cap}
                          className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-[rgba(196,181,253,0.1)] bg-[#141022] px-2.5 py-1.5 text-xs"
                        >
                          <span className="font-mono text-[#ded8ee]">{cap}</span>
                          <input
                            type="checkbox"
                            checked={granted}
                            onChange={() => handleToggleGrant(cap)}
                            className="h-3.5 w-3.5 accent-violet-500 cursor-pointer"
                          />
                        </label>
                      );
                    })}
                  </div>
                )}
                {missingGrants.length > 0 && state.safety.requireExplicitGrant && (
                  <p className="text-[11px] text-amber-300">
                    Approve {missingGrants.length} unchecked capability grant(s) to execute.
                  </p>
                )}
              </div>

              {/* Diagnostics List */}
              <div className="space-y-2 border-t border-[rgba(196,181,253,0.1)] pt-3">
                <div className="text-xs font-medium text-[#ede9f6]">Validation Diagnostics</div>
                {validation.syntaxErrors.length === 0 &&
                validation.securityViolations.length === 0 &&
                validation.numericViolations.length === 0 &&
                validation.warnings.length === 0 ? (
                  <p className="text-xs text-emerald-300/90">
                    Zero syntax, security, or numeric bound issues found.
                  </p>
                ) : (
                  <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                    {[
                      ...validation.securityViolations,
                      ...validation.syntaxErrors,
                      ...validation.numericViolations,
                    ].map((issue, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-rose-500/30 bg-rose-950/25 p-2.5 text-[11px]"
                      >
                        <div className="font-mono text-rose-300">
                          Line {issue.line} · {issue.code}
                        </div>
                        <div className="mt-0.5 text-rose-100">{issue.message}</div>
                      </div>
                    ))}
                    {validation.warnings.map((w, idx) => (
                      <div
                        key={`w-${idx}`}
                        className="rounded-lg border border-amber-400/30 bg-amber-950/20 p-2.5 text-[11px]"
                      >
                        <div className="font-mono text-amber-300">Line {w.line} · {w.code}</div>
                        <div className="mt-0.5 text-amber-100">{w.message}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </aside>
          </div>

          {/* Consoles */}
          <section className="cx-panel rounded-xl overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(196,181,253,0.1)] px-4 py-2">
              <div className="flex items-center gap-1">
                {([
                  ['output', `Output (${consoleEntries.length})`],
                  ['errors', `Errors & Warnings (${errorEntries.length})`],
                  ['history', `Execution History (${history.length})`],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setConsoleTab(key)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                      consoleTab === key
                        ? 'bg-violet-600/30 text-violet-100'
                        : 'text-[#9f96b8] hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onClearConsole}
                className="inline-flex items-center gap-1 text-xs text-[#9f96b8] hover:text-white cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>

            <div className="h-44 overflow-y-auto p-3 font-mono text-xs space-y-1.5 bg-[#07050c]">
              {consoleTab === 'output' && (
                consoleEntries.length === 0 ? (
                  <div className="text-[#6f6688]">Output console is empty. Run a validated script to see logs.</div>
                ) : (
                  consoleEntries.map((entry) => (
                    <div key={entry.id} className="flex gap-2.5">
                      <span className="text-[#6f6688] shrink-0">{entry.timestamp}</span>
                      <span
                        className={
                          entry.level === 'error'
                            ? 'text-rose-300'
                            : entry.level === 'warn'
                              ? 'text-amber-300'
                              : entry.level === 'success'
                                ? 'text-emerald-300'
                                : 'text-[#ded8ee]'
                        }
                      >
                        [{entry.source}] {entry.message}
                      </span>
                    </div>
                  ))
                )
              )}

              {consoleTab === 'errors' && (
                errorEntries.length === 0 ? (
                  <div className="text-[#6f6688]">No errors or warnings recorded.</div>
                ) : (
                  errorEntries.map((entry) => (
                    <div key={entry.id} className="flex gap-2.5">
                      <span className="text-[#6f6688] shrink-0">{entry.timestamp}</span>
                      <span className={entry.level === 'error' ? 'text-rose-300' : 'text-amber-300'}>
                        [{entry.source}] {entry.message}
                      </span>
                    </div>
                  ))
                )
              )}

              {consoleTab === 'history' && (
                history.length === 0 ? (
                  <div className="text-[#6f6688]">No execution history yet.</div>
                ) : (
                  history.map((rec) => (
                    <div key={rec.id} className="flex items-start justify-between gap-3 border-b border-[rgba(196,181,253,0.06)] pb-1.5">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <History className="h-3 w-3 text-[#8a80a6]" />
                          <span className="text-[#f5f3ff]">{rec.scriptName}</span>
                          <span
                            className={
                              rec.status === 'success' ? 'text-emerald-300' : 'text-rose-300'
                            }
                          >
                            {rec.status}
                          </span>
                        </div>
                        <div className="text-[#9f96b8] pl-5">{rec.summary}</div>
                      </div>
                      <span className="text-[#6f6688] shrink-0">{rec.timestamp}</span>
                    </div>
                  ))
                )
              )}
            </div>
          </section>
        </div>
      )}

      {subView === 'modules' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <aside className="space-y-2 lg:col-span-4">
            {EXPORTABLE_ARTIFACTS.map((art) => {
              const active = art.id === selectedArtifact.id;
              return (
                <button
                  key={art.id}
                  type="button"
                  onClick={() => setSelectedArtifactId(art.id)}
                  className={`w-full rounded-xl border p-3.5 text-left cx-transition cursor-pointer ${
                    active
                      ? 'border-violet-400/60 bg-violet-950/30'
                      : 'border-[rgba(196,181,253,0.1)] bg-[#100d19] hover:border-violet-400/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium text-[#f5f3ff] truncate">
                      {art.filename}
                    </span>
                    <span className="text-[11px] text-[#9f96b8] shrink-0">{art.category}</span>
                  </div>
                  <p className="mt-1 text-xs text-[#9f96b8] leading-snug">{art.description}</p>
                </button>
              );
            })}
          </aside>

          <section className="cx-panel rounded-xl overflow-hidden lg:col-span-8 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(196,181,253,0.1)] px-4 py-3">
              <div>
                <div className="font-mono text-sm font-semibold text-[#f5f3ff]">
                  {selectedArtifact.filename}
                </div>
                <div className="text-xs text-[#9f96b8]">{selectedArtifact.environment}</div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(selectedArtifact.id, artifactContent)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(196,181,253,0.16)] bg-[#161224] px-3 py-1.5 text-xs text-[#ede9f6] hover:border-violet-400/50 cursor-pointer whitespace-nowrap"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedId === selectedArtifact.id ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => downloadTextFile(selectedArtifact.filename, artifactContent)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-500 cursor-pointer whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
              </div>
            </div>
            <pre className="max-h-[540px] overflow-auto bg-[#07050c] p-4 font-mono text-xs leading-6 text-[#ded8ee] whitespace-pre">
              {artifactContent}
            </pre>
          </section>
        </div>
      )}

      {subView === 'reference' && (
        <section className="cx-glass rounded-xl overflow-hidden">
          <div className="border-b border-[rgba(196,181,253,0.1)] px-5 py-4">
            <h3 className="text-sm font-semibold text-[#f5f3ff]">
              SniperScopeHUD Reference Script Audit
            </h3>
            <p className="mt-1 text-xs text-[#9f96b8]">
              Documented breakdown of every legitimate API retained and improved vs every targeting, scanning, or unfair component excluded from COOLEXC.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-[rgba(196,181,253,0.08)] text-xs text-[#9f96b8]">
                <tr>
                  <th className="px-5 py-3 font-medium">Component / Logic</th>
                  <th className="px-4 py-3 font-medium">Disposition</th>
                  <th className="px-5 py-3 font-medium">Rationale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(196,181,253,0.07)]">
                {REFERENCE_SCRIPT_AUDIT.map((item) => (
                  <tr key={item.component}>
                    <td className="px-5 py-3 font-mono text-xs text-[#f5f3ff]">{item.component}</td>
                    <td className="px-4 py-3 text-xs font-medium capitalize">
                      <span
                        className={
                          item.status === 'excluded'
                            ? 'text-rose-300'
                            : item.status === 'improved'
                              ? 'text-violet-300'
                              : 'text-emerald-300'
                        }
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-[#b3aac8]">{item.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

import React from 'react';

interface ToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}

export function ToggleSwitch({ checked, onChange, label, description, disabled = false }: ToggleProps) {
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <div className="min-w-0">
        <div className="text-sm font-medium text-[#ede9f6]">{label}</div>
        {description && <p className="mt-0.5 text-xs text-[#9f96b8] leading-relaxed">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border cx-transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 disabled:cursor-not-allowed disabled:opacity-45 ${
          checked
            ? 'border-violet-400/70 bg-violet-600'
            : 'border-[rgba(196,181,253,0.2)] bg-[#1c172c]'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-sm cx-transition ${
            checked ? 'translate-x-5.5' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

interface SliderFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  onChange: (value: number) => void;
  hint?: string;
  disabled?: boolean;
}

export function SliderField({
  label,
  value,
  min,
  max,
  step,
  displayValue,
  onChange,
  hint,
  disabled = false,
}: SliderFieldProps) {
  const id = React.useId();
  return (
    <div className="space-y-2 py-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-[#ede9f6]">
          {label}
        </label>
        <span className="font-mono text-xs tabular-nums text-violet-300">{displayValue}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="cx-slider w-full disabled:opacity-45"
      />
      {hint && <p className="text-xs text-[#9f96b8]">{hint}</p>}
    </div>
  );
}

interface SectionHeaderProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function SectionHeader({ title, description, action }: SectionHeaderProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[rgba(196,181,253,0.1)] pb-4">
      <div>
        <h2
          className="text-xl font-semibold tracking-tight text-[#f5f3ff]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {title}
        </h2>
        {description && <p className="mt-1 max-w-2xl text-sm text-[#9f96b8]">{description}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  );
}

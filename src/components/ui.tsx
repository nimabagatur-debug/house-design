'use client';
import { useEffect, useState, type ReactNode } from 'react';

export function NumField({ label, value, unit, onChange, onCommit, step = 1 }: { label: string; value: number; unit?: string; onChange: (v: number) => void; onCommit: () => void; step?: number }) {
  const [v, setV] = useState(String(value));
  useEffect(() => { setV(String(value)); }, [value]);
  return (
    <label className="flex flex-col gap-1 text-xs font-semibold text-ink-soft dark:text-slate-400 min-w-0">
      {label}
      <span className="flex items-center rounded-xl border border-line dark:border-line-dark bg-paper/60 dark:bg-paper-dark px-2.5 focus-within:ring-2 focus-within:ring-accent">
        <input type="number" inputMode="decimal" step={step} value={v} aria-label={label}
          onChange={(e) => { setV(e.target.value); const n = parseFloat(e.target.value); if (isFinite(n)) onChange(n); }}
          onBlur={onCommit} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
          className="w-full bg-transparent py-2 text-[15px] font-semibold text-ink dark:text-slate-100 outline-none" />
        {unit && <span className="text-xs text-ink-soft dark:text-slate-400">{unit}</span>}
      </span>
    </label>
  );
}
export function TextField({ label, value, onChange, onCommit }: { label: string; value: string; onChange: (v: string) => void; onCommit: () => void }) {
  const [v, setV] = useState(value);
  useEffect(() => { setV(value); }, [value]);
  return (
    <label className="flex flex-col gap-1 text-xs font-semibold text-ink-soft dark:text-slate-400 min-w-0">
      {label}
      <input value={v} onChange={(e) => { setV(e.target.value); onChange(e.target.value); }} onBlur={onCommit} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
        className="rounded-xl border border-line dark:border-line-dark bg-paper/60 dark:bg-paper-dark px-3 py-2 text-[15px] font-semibold text-ink dark:text-slate-100 outline-none focus:ring-2 focus:ring-accent" />
    </label>
  );
}
export function ColorField({ label, value, onChange, onCommit }: { label: string; value: string; onChange: (v: string) => void; onCommit: () => void }) {
  return (
    <label className="flex items-center justify-between gap-3 text-xs font-semibold text-ink-soft dark:text-slate-400">
      {label}
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} onBlur={onCommit} className="h-9 w-24 cursor-pointer rounded-lg border border-line dark:border-line-dark bg-transparent p-0.5" />
    </label>
  );
}
export function SelectField({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-semibold text-ink-soft dark:text-slate-400">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="rounded-xl border border-line dark:border-line-dark bg-paper/60 dark:bg-paper-dark px-3 py-2 text-[15px] font-semibold text-ink dark:text-slate-100 outline-none focus:ring-2 focus:ring-accent">
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}
export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 py-1 text-sm text-ink dark:text-slate-200">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-[18px] w-[18px] accent-accent" />{label}
    </label>
  );
}
export function Btn({ children, onClick, kind = 'ghost', className = '', title, disabled, ariaLabel }: { children: ReactNode; onClick?: () => void; kind?: 'primary' | 'ghost' | 'danger' | 'dark' | 'plain'; className?: string; title?: string; disabled?: boolean; ariaLabel?: string }) {
  const k = {
    primary: 'bg-accent text-white hover:bg-accent-dark',
    dark: 'bg-ink text-white hover:bg-black dark:bg-slate-100 dark:text-ink',
    ghost: 'border border-line dark:border-line-dark bg-white dark:bg-panel-dark text-ink dark:text-slate-100 hover:bg-paper dark:hover:bg-paper-dark',
    danger: 'border border-orange-200 dark:border-orange-900 bg-orange-50 dark:bg-orange-950/40 text-orange-800 dark:text-orange-300 hover:bg-orange-100',
    plain: 'text-ink dark:text-slate-100 hover:bg-paper dark:hover:bg-paper-dark',
  }[kind];
  return <button type="button" title={title} aria-label={ariaLabel} disabled={disabled} onClick={onClick} className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-3.5 text-sm font-bold transition disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${k} ${className}`}>{children}</button>;
}
export function Section({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={'flex flex-col gap-3 border-b border-line dark:border-line-dark px-4 py-4 last:border-0 ' + className}>
      {title && <h3 className="text-[13px] font-extrabold text-ink dark:text-slate-100">{title}</h3>}
      {children}
    </section>
  );
}
export function download(url: string, name: string) { const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
export const safeName = (s: string) => (s || 'plan').replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'plan';

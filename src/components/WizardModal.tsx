'use client';
import { useEffect, useMemo, useState } from 'react';
import { L, getLang } from '@/lib/i18n';
import { fromWizard, randomGood, type WizardInput, type Shape } from '@/lib/generate';
import { STYLES, styleName } from '@/lib/styles';
import { validate } from '@/lib/validate';
import { projectArea } from '@/lib/project';
import type { Project } from '@/lib/types';
import { MiniPlan } from './MiniPlan';
import { Icon } from './Icon';

const SHAPES: [Shape, string, string, string][] = [['rect', 'Тэгш өнцөгт', 'Rectangle', 'M4 6h16v12H4z'], ['L', 'Г хэлбэр', 'L-shape', 'M4 4h16v7H11v9H4z'], ['T', 'Т хэлбэр', 'T-shape', 'M3 4h18v6h-6v10H9V10H3z'], ['wings', 'Жигүүртэй', 'Wings', 'M3 3h5v18H3zM8 6h8v11H8zM16 3h5v18h-5z']];
const KINDS: [WizardInput['kind'], string, string][] = [['house', 'Байшин', 'House'], ['summer', 'Зуслангийн байшин', 'Summer house'], ['apartment', 'Орон сууц', 'Apartment']];

function Stepper({ label, value, min, max, step = 1, unit, onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Math.round(v / step) * step)));
  return (
    <div className="flex flex-col gap-1 text-xs font-semibold text-ink-soft dark:text-slate-400">{label}
      <div className="flex items-center rounded-xl border border-line bg-paper/60 dark:border-line-dark dark:bg-paper-dark">
        <button type="button" onClick={() => set(value - step)} aria-label="−" className="h-11 w-11 text-lg font-bold text-ink dark:text-slate-100">−</button>
        <span className="flex-1 text-center text-[15px] font-bold text-ink dark:text-slate-100">{value}{unit ? ' ' + unit : ''}</span>
        <button type="button" onClick={() => set(value + step)} aria-label="+" className="h-11 w-11 text-lg font-bold text-ink dark:text-slate-100">+</button>
      </div>
    </div>
  );
}

/** Setup wizard: a few questions → a complete, editable floor plan */
export function WizardModal({ onClose, onCreate }: { onClose: () => void; onCreate: (p: Project) => void }) {
  const [o, setO] = useState<WizardInput>({ kind: 'house', W: 9, D: 8, floors: 1, bedrooms: 2, baths: 1, garage: false, veranda: false, office: false, style: 'steppe' });
  const set = (k: Partial<WizardInput>) => setO((x) => ({ ...x, ...k }));
  const p = useMemo(() => fromWizard(o), [o]);
  const issues = useMemo(() => validate(p).filter((i) => i.level === 'error').length, [p]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onClose]);
  const mn = getLang() === 'mn', apt = o.kind === 'apartment';
  const chk = (k: 'garage' | 'veranda' | 'office', label: string, dis = false) => (
    <label className={`flex min-h-[44px] items-center gap-2.5 rounded-xl border px-3 text-sm font-semibold ${o[k] ? 'border-accent bg-accent-soft text-accent dark:bg-accent/20' : 'border-line dark:border-line-dark'} ${dis ? 'opacity-40' : ''}`}>
      <input type="checkbox" checked={o[k]} disabled={dis} onChange={(e) => set({ [k]: e.target.checked })} className="h-4 w-4 accent-[#2f6fed]" />{label}</label>
  );
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={L('Шинэ төсөл', 'New project')} onClick={onClose}>
      <div className="flex max-h-[94dvh] w-full max-w-[1040px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-panel-dark sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 dark:border-line-dark">
          <div><h2 className="text-xl font-extrabold">{L('Төлөвлөгөө үүсгэх', 'Create a floor plan')}</h2><p className="text-sm text-ink-soft dark:text-slate-400">{L('Хэдэн асуултад хариулбал өрөө, хаалга, цонх, тавилгатай бэлэн төлөвлөгөө гарна. Дараа нь бүгдийг засна.', 'Answer a few questions to get a ready plan with rooms, doors, windows and furniture. Everything stays editable.')}</p></div>
          <button onClick={onClose} aria-label={L('Хаах', 'Close')} className="flex h-10 w-10 flex-none items-center justify-center rounded-xl hover:bg-paper dark:hover:bg-paper-dark"><Icon n="x" /></button>
        </div>
        <div className="grid min-h-0 flex-1 gap-5 overflow-y-auto p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-paper p-1 dark:bg-paper-dark">
              {KINDS.map(([k, a, b]) => <button key={k} onClick={() => set({ kind: k, floors: k === 'apartment' ? 1 : o.floors, ...(k === 'apartment' ? { W: 9, D: 7, garage: false, veranda: false } : k === 'summer' ? { W: 6, D: 8, floors: 1, veranda: true } : {}) })} aria-pressed={o.kind === k} className={`min-h-[40px] rounded-lg px-2 text-sm font-bold ${o.kind === k ? 'bg-white shadow-sm dark:bg-panel-dark' : 'text-ink-soft dark:text-slate-400'}`}>{mn ? a : b}</button>)}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Stepper label={L('Өргөн', 'Width')} value={o.W} min={5} max={20} step={.5} unit="m" onChange={(v) => set({ W: v })} />
              <Stepper label={L('Гүн', 'Depth')} value={o.D} min={5} max={20} step={.5} unit="m" onChange={(v) => set({ D: v })} />
              <Stepper label={L('Унтлагын өрөө', 'Bedrooms')} value={o.bedrooms} min={0} max={6} onChange={(v) => set({ bedrooms: v })} />
              <Stepper label={L('Угаалгын өрөө', 'Bathrooms')} value={o.baths} min={1} max={2} onChange={(v) => set({ baths: v })} />
            </div>
            {!apt && <div className="grid grid-cols-2 gap-1 rounded-xl bg-paper p-1 dark:bg-paper-dark" role="group" aria-label={L('Давхар', 'Storeys')}>
              {[1, 2].map((n) => <button key={n} onClick={() => set({ floors: n as 1 | 2 })} aria-pressed={o.floors === n} className={`min-h-[40px] rounded-lg text-sm font-bold ${o.floors === n ? 'bg-white shadow-sm dark:bg-panel-dark' : 'text-ink-soft dark:text-slate-400'}`}>{n === 1 ? L('1 давхар', '1 storey') : L('2 давхар, шаттай', '2 storeys with stairs')}</button>)}
            </div>}
            {!apt && o.floors === 1 && <div className="flex flex-col gap-2"><span className="text-xs font-semibold text-ink-soft dark:text-slate-400">{L('Байшингийн хэлбэр', 'House shape')}</span>
              <div className="grid grid-cols-4 gap-2">{SHAPES.map(([k, a, b, d]) => <button key={k} onClick={() => set({ shape: k })} aria-pressed={(o.shape || 'rect') === k} className={`flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-xl border text-xs font-bold ${(o.shape || 'rect') === k ? 'border-accent bg-accent-soft text-accent dark:bg-accent/20' : 'border-line dark:border-line-dark'}`}><svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" fillOpacity=".25" stroke="currentColor" strokeWidth="1.6"><path d={d} /></svg>{mn ? a : b}</button>)}</div></div>}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {chk('garage', L('Гараж', 'Garage'), apt)}{chk('veranda', L('Веранда', 'Veranda'), apt || o.floors === 2)}{chk('office', L('Ажлын өрөө', 'Study'))}
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-ink-soft dark:text-slate-400">{L('Хэв маяг', 'Style')}</span>
              <div className="grid grid-cols-3 gap-2">
                {STYLES.map((s) => <button key={s.key} onClick={() => set({ style: s.key })} aria-pressed={o.style === s.key} className={`flex flex-col gap-1.5 rounded-xl border p-2 text-left ${o.style === s.key ? 'border-accent ring-2 ring-accent/30' : 'border-line dark:border-line-dark'}`}>
                  <span className="flex h-5 overflow-hidden rounded-md">{s.swatch.map((c, i) => <i key={i} className="flex-1" style={{ background: c }} />)}</span><b className="text-xs leading-tight">{styleName(s)}</b></button>)}
              </div>
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              {p.floors.map((f, i) => (
                <figure key={f.id} className="flex min-w-0 flex-1 basis-[240px] flex-col gap-1 rounded-2xl border border-line bg-[#fbfcfd] p-2 dark:border-line-dark dark:bg-paper-dark">
                  <MiniPlan p={p} floor={i} w={440} h={340} detail />
                  <figcaption className="px-1 text-xs font-semibold text-ink-soft dark:text-slate-400">{f.name} · {f.rooms.map((r) => r.name).join(', ')}</figcaption>
                </figure>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2 text-sm">
              <span className="flex flex-col rounded-xl bg-paper p-3 dark:bg-paper-dark"><span className="text-xs text-ink-soft dark:text-slate-400">{L('Талбай', 'Area')}</span><b className="text-lg">{projectArea(p).toFixed(0)} m²</b></span>
              <span className="flex flex-col rounded-xl bg-paper p-3 dark:bg-paper-dark"><span className="text-xs text-ink-soft dark:text-slate-400">{L('Өрөө', 'Rooms')}</span><b className="text-lg">{p.floors.reduce((a, f) => a + f.rooms.length, 0)}</b></span>
              <span className="flex flex-col rounded-xl bg-paper p-3 dark:bg-paper-dark"><span className="text-xs text-ink-soft dark:text-slate-400">{L('Алдаа', 'Problems')}</span><b className={`text-lg ${issues ? 'text-orange-700 dark:text-orange-400' : 'text-emerald-700 dark:text-emerald-400'}`}>{issues}</b></span>
            </div>
            {issues > 0 && <p className="text-xs text-ink-soft dark:text-slate-400">{L('Зарим өрөө хэт жижиг эсвэл хаалгагүй байж магадгүй — хэмжээг томруулах эсвэл өрөөний тоог багасгаарай. Дараа нь «Үзүүлэлт» хэсэгт дэлгэрэнгүй харна.', 'Some rooms may be too small or lack a door — make the house bigger or ask for fewer rooms. Details appear under Specs later.')}</p>}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4 dark:border-line-dark">
          <span className="text-xs text-ink-soft dark:text-slate-400">{L('Үзэл баримтлалын төлөвлөгөө — мэргэжлийн хяналт шаардлагатай.', 'Conceptual plan — needs professional review.')}</span>
          <div className="flex gap-2">
            <button onClick={() => onCreate(randomGood(Date.now(), validate))} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-line px-4 font-bold dark:border-line-dark"><Icon n="dice" size={18} />{L('Санамсаргүй', 'Random')}</button>
            <button onClick={onClose} className="min-h-[44px] rounded-xl border border-line px-4 font-bold dark:border-line-dark">{L('Болих', 'Cancel')}</button>
            <button onClick={() => onCreate(fromWizard(o))} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-accent px-5 font-bold text-white hover:bg-accent-dark"><Icon n="wand" size={18} />{L('Үүсгэх', 'Create plan')}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

'use client';
import { useMemo } from 'react';
import { useEditor } from '@/store/editor';
import { L, getLang } from '@/lib/i18n';
import { buildStages, schedule } from '@/lib/stages';
import { MONTHS_MN, MONTHS_EN } from '@/lib/heat';
import { money, moneyM } from '@/lib/cost';
import { Fn } from './Footnotes';

const COL = ['#8a6446', '#7d8a92', '#c4572e', '#5d8a4e', '#2a5d9f', '#3a7fb5', '#e8a33d', '#8a63d2', '#2f9e78', '#6f8f99'];

/** Stages with cost and a season-aware calendar, plus a savings plan */
export default function BuildPlan() {
  const p = useEditor((s) => s.project)!, rev = useEditor((s) => s.rev);
  useEditor((s) => s.lang); useEditor((s) => s.project?.costs.currency);
  const mutate = useEditor((s) => s.mutate);
  const b = { start: 3, crews: 1, years: 2, ...(p.build || {}) };
  const set = (k: 'start' | 'crews' | 'years', v: number) => mutate((P) => { P.build = { start: 3, crews: 1, years: 2, ...(P.build || {}), [k]: v }; });
  const stages = useMemo(() => buildStages(p, b.crews), [p, rev, b.crews]); // eslint-disable-line react-hooks/exhaustive-deps
  const { slots, weeks } = useMemo(() => schedule(stages, b.start), [stages, b.start]);
  const total = stages.reduce((a, s) => a + s.cost, 0), months = getLang() === 'mn' ? MONTHS_MN : MONTHS_EN;
  const nM = Math.max(6, Math.ceil(weeks / 4.345) + 1), W = (w: number) => `${(w / 4.345 / nM) * 100}%`;
  const sel = 'rounded-xl border border-line bg-paper/60 px-3 py-2 text-[15px] font-semibold outline-none dark:border-line-dark dark:bg-paper-dark';
  let cum = 0;
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 dark:border-line-dark dark:bg-panel-dark">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div><h2 className="text-[17px] font-extrabold">{L('Барих дараалал, хуваарь', 'Build plan and timeline')}</h2>
          <p className="text-xs text-ink-soft dark:text-slate-400">{L('Ажлын үе шат, зардал, ойролцоо хугацаа. Шороо, бетон, өрлөг, дээврийн ажлыг 4–10-р сард хийнэ гэж тооцов.', 'Work stages with cost and rough duration. Digging, concrete, masonry and roofing are kept to April–October.')}<Fn n={9} /></p></div>
        <b className="text-lg">{moneyM(total)}</b>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs font-semibold text-ink-soft dark:text-slate-400">{L('Эхлэх сар', 'Start month')}<select className={sel} value={b.start} onChange={(e) => set('start', +e.target.value)}>{months.map((m, i) => <option key={i} value={i}>{m}</option>)}</select></label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-ink-soft dark:text-slate-400">{L('Ажиллах баг', 'Work crews')}<select className={sel} value={b.crews} onChange={(e) => set('crews', +e.target.value)}>{[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-ink-soft dark:text-slate-400">{L('Хуримтлуулах хугацаа', 'Saving period')}<select className={sel} value={b.years} onChange={(e) => set('years', +e.target.value)}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} {L('жил', n > 1 ? 'years' : 'year')}</option>)}</select></label>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[[L('Нийт хугацаа', 'Total time'), `≈ ${Math.ceil(weeks / 4.345)} ${L('сар', 'months')}`], [L('Сард хуримтлуулах', 'Save per month'), moneyM(total / (b.years * 12))], [L('Ажлын долоо хоног', 'Working weeks'), String(stages.reduce((a, s) => a + s.weeks, 0))]].map(([a, v]) => (
          <div key={a} className="flex flex-col rounded-xl bg-paper p-3 dark:bg-paper-dark"><span className="text-xs text-ink-soft dark:text-slate-400">{a}</span><b className="text-[17px]">{v}</b></div>))}
      </div>
      {/* calendar */}
      <div className="overflow-x-auto">
        <div className="min-w-[560px]">
          <div className="relative ml-[170px] flex h-6 text-[10px] text-ink-soft dark:text-slate-400">
            {Array.from({ length: nM }, (_, i) => { const m = (b.start + i) % 12, out = m >= 3 && m <= 9; return <span key={i} className={`flex flex-1 items-center justify-center border-l border-line dark:border-line-dark ${out ? 'bg-emerald-50 dark:bg-emerald-950/30' : 'bg-sky-50 dark:bg-sky-950/30'}`}>{getLang() === 'mn' ? m + 1 : months[m]}</span>; })}
          </div>
          {slots.map((sl, i) => (
            <div key={sl.stage.key} className="flex h-8 items-center border-t border-line dark:border-line-dark">
              <span className="w-[170px] flex-none truncate pr-2 text-[13px] font-semibold" title={sl.stage.note}>{sl.stage.name}</span>
              <span className="relative h-full flex-1"><i className="absolute top-1.5 h-5 rounded-md" style={{ left: W(sl.start), width: W(sl.end - sl.start), background: COL[i % COL.length] }} title={`${sl.stage.weeks} ${L('долоо хоног', 'weeks')}`} /></span>
            </div>))}
          <div className="ml-[170px] mt-1 flex gap-4 text-[11px] text-ink-soft dark:text-slate-400"><span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-emerald-200" />{L('Барилгын улирал (4–10-р сар)', 'Building season (Apr–Oct)')}</span><span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-sm bg-sky-200" />{L('Өвөл — зөвхөн дотор ажил', 'Winter — indoor work only')}</span></div>
        </div>
      </div>
      {/* cost per stage */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead><tr className="text-left text-xs text-ink-soft dark:text-slate-400"><th className="px-2 py-2">{L('Үе шат', 'Stage')}</th><th className="px-2 py-2 text-right">{L('Хугацаа', 'Time')}</th><th className="px-2 py-2 text-right">{L('Зардал', 'Cost')}</th><th className="px-2 py-2 text-right">{L('Хуримтлагдсан', 'Running total')}</th></tr></thead>
          <tbody>{stages.map((s, i) => { cum += s.cost; return (
            <tr key={s.key} className="border-b border-line align-top dark:border-line-dark"><td className="px-2 py-2"><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 flex-none rounded-sm" style={{ background: COL[i % COL.length] }} /><b>{s.name}</b></span><span className="block pl-[18px] text-xs text-ink-soft dark:text-slate-400">{s.note}</span></td>
              <td className="whitespace-nowrap px-2 py-2 text-right">{s.weeks} {L('д/х', 'wk')}</td><td className="whitespace-nowrap px-2 py-2 text-right font-semibold">{money(s.cost)}</td><td className="whitespace-nowrap px-2 py-2 text-right text-ink-soft dark:text-slate-400">{Math.round((cum / total) * 100)}%</td></tr>); })}</tbody>
        </table>
      </div>
      <p className="text-xs leading-relaxed text-ink-soft dark:text-slate-400">{L('Хугацааг ажлын хэмжээнээс ойролцоогоор тооцов (1 баг). Ажлын хөлс «Нэгж үнэ» хэсгийн хувиар орсон. Инженерийн шугам сүлжээний зардал материалын 15% гэж тооцсон ойролцоо дүн.', 'Durations are rough, from work quantities (per crew). Labour uses the percentage under Unit prices. Utilities are a rough 15% of materials.')}</p>
    </section>
  );
}

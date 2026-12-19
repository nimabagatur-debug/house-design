'use client';
import { useMemo } from 'react';
import { useEditor } from '@/store/editor';
import { t } from '@/lib/i18n';
import { byRoom, calcCost, costRows, fmtQ, getPath, money, moneyM, priceRows, setPath, setCurrency, DEFAULT_RATE } from '@/lib/cost';
import { takeoff, GRP_NAME, MATS } from '@/lib/materials';
import { L } from '@/lib/i18n';
import { toXLSX } from '@/lib/exports';
import { fmtArea } from '@/lib/units';
import { Fn, Footnotes } from './Footnotes';
import BuildPlan from './BuildPlan';
import { projectArea, defCosts } from '@/lib/project';
import { Btn, download, safeName } from './ui';
import { Icon } from './Icon';

const GROUP_COL = ['#2f6fed', '#f08c3a', '#2f9e78', '#8a63d2'];

export default function CostView() {
  const p = useEditor((s) => s.project)!;
  const rev = useEditor((s) => s.rev);
  useEditor((s) => s.lang);
  const mutate = useEditor((s) => s.mutate), toast = useEditor((s) => s.showToast);
  setCurrency(p);
  const R = useMemo(() => calcCost(p), [p, rev, p.costs.currency, p.costs.rate]); // eslint-disable-line react-hooks/exhaustive-deps
  const rooms = useMemo(() => byRoom(p), [p, rev]); // eslint-disable-line react-hooks/exhaustive-deps
  const area = projectArea(p);
  const groups = [...new Set(R.L.map((l) => l.grp))];
  const gsum = groups.map((g, i) => ({ g, v: R.L.filter((l) => l.grp === g).reduce((a, l) => a + l.total, 0), c: GROUP_COL[i % 4] }));
  const byFloor = p.floors.map((f) => ({ n: f.name, t: R.L.filter((l) => l.floor === f.name).reduce((a, l) => a + l.total, 0) }));
  const C = p.costs;
  const M = useMemo(() => takeoff(p), [p, rev]); // eslint-disable-line react-hooks/exhaustive-deps
  const mgroups = [...new Set(M.lines.map((l) => l.grp))];
  const xlsx = () => { const u8 = toXLSX(p); download(URL.createObjectURL(new Blob([u8], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })), safeName(p.name) + '-cost.xlsx'); };
  const rows = () => costRows(R);
  const csv = () => '\ufeff' + rows().map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? '"' + String(c).replace(/"/g, '""') + '"' : c)).join(',')).join('\n');

  const Bars = ({ list }: { list: { n: string; t: number }[] }) => {
    const m = Math.max(1, ...list.map((x) => x.t));
    if (!list.length) return <p className="text-sm text-ink-soft">—</p>;
    return <div className="flex flex-col gap-2.5">{list.map((x, i) => (
      <div key={i} className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_auto] items-center gap-3 text-sm">
        <span className="truncate">{x.n}</span>
        <span className="h-2.5 overflow-hidden rounded-md bg-paper dark:bg-paper-dark"><i className="block h-full rounded-md bg-accent" style={{ width: `${(x.t / m) * 100}%` }} /></span>
        <b className="text-right">{moneyM(x.t)}</b>
      </div>))}</div>;
  };

  return (
    <div className="absolute inset-0 overflow-auto">
      <div className="mx-auto grid max-w-[1320px] gap-5 p-4 sm:p-7 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-5">
          <section className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 dark:border-line-dark dark:bg-panel-dark sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-sm font-semibold text-ink-soft dark:text-slate-400">{t('costTotal')} · {fmtArea(area, 0)} · {p.floors.length} {t('floor').toLowerCase()}</span>
                <h1 className="text-[40px] font-extrabold leading-[1.05] tracking-tight sm:text-[46px]">{moneyM(R.total)}</h1>
                <span className="text-sm text-ink-soft dark:text-slate-400">{area > 0 ? `≈ ${moneyM(R.total / area)} ${t('perM2')} · ` : ''}{t('costSub', { a: money(R.sub), l: C.labour, b: money(R.lab), c: C.contingency, d: money(R.con) })}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="flex items-center gap-1 rounded-xl bg-paper p-1 dark:bg-paper-dark" role="group" aria-label={L('Мөнгөн тэмдэгт', 'Currency')}>
                  {(['MNT', 'USD'] as const).map((c) => <button key={c} onClick={() => mutate((P) => { P.costs.currency = c; })} aria-pressed={(C.currency || 'MNT') === c} className={`rounded-lg px-3 py-1.5 text-sm font-bold ${(C.currency || 'MNT') === c ? 'bg-white shadow-sm dark:bg-panel-dark' : 'text-ink-soft dark:text-slate-400'}`}>{c === 'MNT' ? '₮' : '$'}</button>)}
                </div>
                {C.currency === 'USD' && <label className="flex items-center gap-1.5 rounded-xl border border-line px-2.5 text-xs font-semibold text-ink-soft dark:border-line-dark">1 $ =<input type="number" defaultValue={C.rate || DEFAULT_RATE} key={'rate' + rev} onBlur={(e) => { const v = Math.max(1, parseFloat(e.target.value) || DEFAULT_RATE); mutate((P) => { P.costs.rate = v; }); }} className="w-20 bg-transparent py-2 text-right text-sm font-bold text-ink outline-none dark:text-slate-100" aria-label={L('Ханш', 'Exchange rate')} />₮<Fn n={8} /></label>}
                <Btn kind="primary" onClick={xlsx}><Icon n="dl" size={18} />Excel (.xlsx)</Btn>
                <Btn onClick={() => download(URL.createObjectURL(new Blob([csv()], { type: 'text/csv' })), safeName(p.name) + '-cost.csv')}><Icon n="dl" size={18} />{t('downloadCsv')}</Btn>
                <Btn onClick={async () => { try { await navigator.clipboard.writeText(rows().map((r) => r.join('\t')).join('\n')); toast(t('copied')); } catch { /* blocked */ } }}><Icon n="copy" size={18} />{t('copyTable')}</Btn>
              </div>
            </div>
            <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-lg">{gsum.map((g) => <span key={g.g} style={{ width: `${(g.v / Math.max(1, R.sub)) * 100}%`, background: g.c }} />)}</div>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{gsum.map((g) => (
              <div key={g.g} className="flex flex-col gap-1"><span className="flex items-center gap-1.5 text-[13px] text-ink-soft dark:text-slate-400"><i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: g.c }} />{g.g}</span><b className="text-xl">{moneyM(g.v)}</b></div>))}</div>
            <p className="text-xs leading-relaxed text-ink-soft dark:text-slate-400">{t('costNote')}</p>
          </section>
          <div className="grid gap-5 md:grid-cols-2">
            <section className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5 dark:border-line-dark dark:bg-panel-dark"><h2 className="text-[17px] font-extrabold">{t('byFloor')}</h2><Bars list={byFloor} /></section>
            <section className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5 dark:border-line-dark dark:bg-panel-dark"><h2 className="text-[17px] font-extrabold">{t('byRoom')}</h2><p className="-mt-2 text-xs text-ink-soft dark:text-slate-400">{t('byRoomNote')}</p><Bars list={rooms} /></section>
          </div>
          <section className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5 dark:border-line-dark dark:bg-panel-dark">
            <h2 className="text-[17px] font-extrabold">{t('qtyCost')}</h2>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead><tr className="text-left text-xs text-ink-soft dark:text-slate-400"><th className="px-3 py-2">{t('item')}</th><th className="px-3 py-2">{t('floor')}</th><th className="px-3 py-2 text-right">{t('quantity')}</th><th className="px-3 py-2 text-right">{t('unitPrice')}</th><th className="px-3 py-2 text-right">{t('total')}</th></tr></thead>
                <tbody>
                  {groups.map((g) => [
                    <tr key={g}><td colSpan={5} className="bg-paper px-3 py-2 text-[13px] font-extrabold dark:bg-paper-dark">{g}</td></tr>,
                    ...R.L.filter((l) => l.grp === g).map((l, i) => (
                      <tr key={g + i} className="border-b border-line dark:border-line-dark"><td className="px-3 py-2">{l.name}</td><td className="px-3 py-2">{l.floor}</td><td className="whitespace-nowrap px-3 py-2 text-right">{fmtQ(l.qty, l.unit)} {l.unit}</td><td className="whitespace-nowrap px-3 py-2 text-right">{money(l.price)}</td><td className="whitespace-nowrap px-3 py-2 text-right font-bold">{money(l.total)}</td></tr>)),
                  ])}
                  <tr className="font-semibold"><td colSpan={4} className="px-3 py-2">{t('subtotal')}</td><td className="px-3 py-2 text-right">{money(R.sub)}</td></tr>
                  <tr className="font-semibold"><td colSpan={4} className="px-3 py-2">{t('labour')} {C.labour}%</td><td className="px-3 py-2 text-right">{money(R.lab)}</td></tr>
                  <tr className="font-semibold"><td colSpan={4} className="px-3 py-2">{t('contingency')} {C.contingency}%</td><td className="px-3 py-2 text-right">{money(R.con)}</td></tr>
                  <tr className="text-[15px] font-extrabold text-accent"><td colSpan={4} className="px-3 py-2">{t('total')}</td><td className="px-3 py-2 text-right">{money(R.total)}</td></tr>
                </tbody>
              </table>
            </div>
          </section>
          <section className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5 dark:border-line-dark dark:bg-panel-dark">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div><h2 className="text-[17px] font-extrabold">{L('Материалын тооцоо', 'Material take-off')}<Fn n={9} /></h2>
                <p className="text-xs text-ink-soft dark:text-slate-400">{L('Зураг болон «Үзүүлэлт» хэсгийн хананы системээс тооцсон гол материалууд. Үнэ нь жишээ — нийлүүлэгчийнхээ үнээр солино уу.', 'Main materials worked out from the plan and the wall system under Specs. Prices are samples — enter your supplier\'s prices.')}</p></div>
              <b className="text-lg">{money(M.total)}</b>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead><tr className="text-left text-xs text-ink-soft dark:text-slate-400"><th className="px-3 py-2">{L('Материал', 'Material')}</th><th className="px-3 py-2 text-right">{t('quantity')}</th><th className="px-3 py-2 text-right">{t('unitPrice')} (₮)</th><th className="px-3 py-2 text-right">{t('total')}</th></tr></thead>
                <tbody>
                  {mgroups.map((g) => [
                    <tr key={g}><td colSpan={4} className="bg-paper px-3 py-2 text-[13px] font-extrabold dark:bg-paper-dark">{GRP_NAME[g]()}</td></tr>,
                    ...M.lines.filter((l) => l.grp === g).map((l) => (
                      <tr key={l.key} className="border-b border-line dark:border-line-dark">
                        <td className="px-3 py-2">{l.name}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-right">{l.unit === 'pcs' || l.unit === 'kg' ? Math.round(l.qty).toLocaleString('en-US') : l.qty.toFixed(1)} {l.unit === 'pcs' ? t('pcs') : l.unit}</td>
                        <td className="px-3 py-1 text-right"><input type="number" min={0} defaultValue={l.price} key={l.key + rev} aria-label={l.name}
                          onBlur={(e) => { const v = Math.max(0, parseFloat(e.target.value) || 0); if (v !== l.price) mutate((P) => { P.costs.mat = { ...(P.costs.mat || {}), [l.key]: v }; }); }}
                          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
                          className="w-28 rounded-lg border border-line bg-paper/60 px-2 py-1.5 text-right text-sm font-semibold outline-none dark:border-line-dark dark:bg-paper-dark" /></td>
                        <td className="whitespace-nowrap px-3 py-2 text-right font-semibold">{money(l.total)}</td>
                      </tr>)),
                  ])}
                  <tr className="text-[15px] font-extrabold text-accent"><td colSpan={3} className="px-3 py-2">{L('Материалын нийт дүн', 'Materials total')}</td><td className="px-3 py-2 text-right">{money(M.total)}</td></tr>
                </tbody>
              </table>
            </div>
            {C.mat && Object.keys(C.mat).length > 0 && <div><Btn onClick={() => mutate((P) => { P.costs.mat = {}; })}>{L('Материалын үнийг анхны болгох', 'Reset material prices')}</Btn></div>}
            <p className="text-xs text-ink-soft dark:text-slate-400">{L(`Хаягдал: тоосго, блок +5%. Арматур: бетоны м³ тутамд 60–90 кг. ${MATS.length} төрлийн материал.`, `Waste: bricks and blocks +5%. Rebar: 60–90 kg per m³ of concrete. ${MATS.length} material types.`)}</p>
          </section>
          <BuildPlan />
          <Footnotes ids={[8, 9]} />
        </div>
        <aside className="flex h-fit flex-col gap-3 rounded-2xl border border-line bg-white p-5 dark:border-line-dark dark:bg-panel-dark">
          <h2 className="text-[17px] font-extrabold">{t('unitPrices')}</h2>
          <div className="flex flex-col gap-1.5">
            {priceRows().map(([path, label, unit]) => (
              <label key={path} className="grid grid-cols-[minmax(0,1fr)_150px] items-center gap-2 text-[13px]">
                <span className="truncate">{label}</span>
                <span className="flex items-center rounded-xl border border-line bg-paper/60 px-2.5 dark:border-line-dark dark:bg-paper-dark">
                  <input type="number" min={0} defaultValue={+getPath(C, path) || 0} key={path + rev} aria-label={label}
                    onBlur={(e) => { const v = Math.max(0, parseFloat(e.target.value) || 0); if (v !== +getPath(C, path)) mutate((P) => setPath(P.costs, path, v)); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
                    className="w-full bg-transparent py-2 text-right text-sm font-semibold outline-none" />
                  <span className="ml-1.5 whitespace-nowrap text-[11px] text-ink-soft dark:text-slate-400">{unit}</span>
                </span>
              </label>
            ))}
          </div>
          <Btn onClick={() => mutate((P) => { P.costs = defCosts(); })}>{t('resetPrices')}</Btn>
        </aside>
      </div>
    </div>
  );
}

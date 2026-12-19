'use client';
import { useMemo } from 'react';
import { useEditor } from '@/store/editor';
import { L, getLang } from '@/lib/i18n';
import { heatLoss, fuelCost, defHeat, FUELS, MONTHS_MN, MONTHS_EN, type Fuel } from '@/lib/heat';
import { defSpec, roofR, floorR } from '@/lib/specs';
import { money, moneyM } from '@/lib/cost';
import { Fn } from './Footnotes';

/** Yearly heating energy and fuel cost, with an insulation comparison */
export default function HeatCard() {
  const p = useEditor((s) => s.project)!, rev = useEditor((s) => s.rev);
  useEditor((s) => s.lang);
  const mutate = useEditor((s) => s.mutate);
  const h = { ...defHeat(), fuel: 'coal', ...(p.heat || {}) }, fuel = h.fuel as Fuel, sp = p.spec || defSpec();
  const set = (k: string, v: number | string) => mutate((P) => { P.heat = { ...defHeat(), fuel: 'coal', ...(P.heat || {}), [k]: v }; });
  const r = useMemo(() => heatLoss(p, {}, h), [p, rev, h.tIn, h.ach]); // eslint-disable-line react-hooks/exhaustive-deps
  const c = fuelCost(r, fuel, h);
  const scen = useMemo(() => {
    const bare = heatLoss(p, { wallR: .17 + .38 / .7 + .04, roofR: roofR(50), floorR: floorR(0), winU: 2.8 }, h);
    const better = heatLoss(p, { wallR: Math.max(5, (r.H && 1) * 5), roofR: roofR(350), floorR: floorR(150), winU: .9 }, h);
    return [
      { n: L('Дулаалгагүй тоосгон байшин, 2 давхар шил', 'Brick house without insulation, double glazing'), c: fuelCost(bare, fuel, h).cost },
      { n: L('Таны байшин (одоогийн үзүүлэлт)', 'Your house (current spec)'), c: c.cost, me: true },
      { n: L('Сайн дулаалгатай (хана R5, дээвэр 350, 3 давхар шил)', 'Well insulated (walls R5, roof 350, triple glazing)'), c: fuelCost(better, fuel, h).cost },
    ];
  }, [p, rev, fuel, h.coal, h.elec, h.district, h.tIn, h.ach]); // eslint-disable-line react-hooks/exhaustive-deps
  const mx = Math.max(...scen.map((x) => x.c), 1), mm = Math.max(...c.monthly, 1), pm = Math.max(...r.parts.map((x) => x.w), 1);
  const months = getLang() === 'mn' ? MONTHS_MN : MONTHS_EN;
  const num = (k: 'coal' | 'elec' | 'district' | 'tIn', label: string, unit: string) => (
    <label className="flex flex-col gap-1 text-xs font-semibold text-ink-soft dark:text-slate-400">{label}
      <span className="flex items-center rounded-xl border border-line bg-paper/60 px-2.5 dark:border-line-dark dark:bg-paper-dark">
        <input type="number" defaultValue={h[k]} key={k + rev} onBlur={(e) => { const v = parseFloat(e.target.value); if (isFinite(v) && v >= 0) set(k, v); }} className="w-full bg-transparent py-2 text-[15px] font-semibold text-ink outline-none dark:text-slate-100" />
        <span className="whitespace-nowrap text-xs">{unit}</span></span></label>);
  if (p.meta?.kind === 'apartment') return null;
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 dark:border-line-dark dark:bg-panel-dark">
      <div><h2 className="text-[17px] font-extrabold">{L('Халаалтын зардал', 'Heating cost')}</h2>
        <p className="text-xs text-ink-soft dark:text-slate-400">{L('Хана, дээвэр, шал, цонхны дулаан алдагдал болон байршлын цаг уураас тооцсон жилийн ойролцоо дүн. Үнийг өөрөө оруулна уу.', 'A rough yearly figure from the heat lost through walls, roof, floor and windows and the local climate. Enter your own prices.')}</p></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-xs font-semibold text-ink-soft dark:text-slate-400 sm:col-span-2">{L('Халаалтын төрөл', 'Heating type')}
          <select value={fuel} onChange={(e) => set('fuel', e.target.value)} className="w-full rounded-xl border border-line bg-paper/60 px-3 py-2.5 text-[15px] font-semibold outline-none dark:border-line-dark dark:bg-paper-dark">{FUELS.map((f) => <option key={f.key} value={f.key}>{getLang() === 'mn' ? f.mn : f.en}</option>)}</select></label>
        {fuel === 'coal' && num('coal', L('Түлшний үнэ', 'Fuel price'), L('₮/тонн', '₮/t'))}
        {fuel === 'night' && <p className="text-xs text-ink-soft dark:text-slate-400 sm:col-span-2">{L('Гэр хорооллын шөнийн тарифын хөнгөлөлт', 'Ger-district night tariff discount')}<Fn n={4} /></p>}
        {(fuel === 'electric' || fuel === 'night' || fuel === 'heatpump') && num('elec', L('Цахилгааны үнэ', 'Electricity price'), '₮/kWh')}
        {fuel === 'district' && num('district', L('Төлбөр', 'Charge'), L('₮/м²/сар', '₮/m²/month'))}
        {num('tIn', L('Дотор температур', 'Indoor temperature'), '°C')}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[[L('Жилийн зардал', 'Per year'), moneyM(c.cost)], [L('Сард дунджаар (8 сар)', 'Per month (8 months)'), moneyM(c.cost / 8)], [L('Хэрэглээ', 'Use'), c.amount], [L('Хамгийн их чадал', 'Peak load'), r.peakKW.toFixed(1) + ' kW']].map(([a, b]) => (
          <div key={a} className="flex flex-col rounded-xl bg-paper p-3 dark:bg-paper-dark"><span className="text-xs text-ink-soft dark:text-slate-400">{a}</span><b className="text-[17px] leading-tight">{b}</b></div>))}
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-semibold text-ink-soft dark:text-slate-400">{L('Сар бүрийн зардал', 'Cost by month')}<Fn n={2} /><Fn n={3} /></span>
        <div className="flex h-28 items-end gap-1">{c.monthly.map((v, i) => <div key={i} className="flex flex-1 flex-col items-center gap-1" title={`${months[i]}: ${money(v)}`}><i className="block w-full rounded-t bg-orange-400" style={{ height: `${(v / mm) * 88}px` }} /><span className="text-[10px] text-ink-soft dark:text-slate-400">{i + 1}</span></div>)}</div>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold text-ink-soft dark:text-slate-400">{L('Дулаан хаашаа алдагддаг вэ', 'Where the heat goes')}</span>
        {r.parts.map((x) => <div key={x.name} className="grid grid-cols-[120px_minmax(0,1fr)_56px] items-center gap-2 text-sm"><span className="truncate">{x.name}</span><span className="h-2.5 rounded bg-paper dark:bg-paper-dark"><i className="block h-full rounded bg-accent" style={{ width: `${(x.w / pm) * 100}%` }} /></span><b className="text-right">{Math.round((x.w / r.H) * 100)}%</b></div>)}
      </div>
      <div className="flex flex-col gap-2 border-t border-line pt-3 dark:border-line-dark">
        <span className="text-xs font-semibold text-ink-soft dark:text-slate-400">{L('Дулаалгын харьцуулалт — жилд', 'Insulation comparison — per year')}</span>
        {scen.map((x) => <div key={x.n} className="flex flex-col gap-1 text-sm"><span className={`flex justify-between gap-2 ${x.me ? 'font-bold' : ''}`}><span>{x.n}</span><b>{moneyM(x.c)}</b></span><span className="h-2.5 rounded bg-paper dark:bg-paper-dark"><i className={`block h-full rounded ${x.me ? 'bg-accent' : 'bg-slate-400'}`} style={{ width: `${(x.c / mx) * 100}%` }} /></span></div>)}
        {scen[0].c > c.cost && <p className="text-sm">{L(`Таны дулаалга дулаалгагүй байшинтай харьцуулахад жилд ойролцоогоор ${moneyM(scen[0].c - c.cost)} хэмнэнэ.`, `Your insulation saves about ${moneyM(scen[0].c - c.cost)} a year compared with an uninsulated house.`)}</p>}
      </div>
      <p className="text-xs leading-relaxed text-ink-soft dark:text-slate-400"><Fn n={1} /><Fn n={9} /> {L(`Тооцоо: дулааны градус-хоног ≈${Math.round(r.hdd)}, ${sp.region === 'ub' ? 'Улаанбаатарын' : 'байршлын'} сарын дундаж температураар. Шөнийн хөнгөлөлттэй хувилбарт 11–3-р сард шөнийн хэрэглээний 1,500 кВт.ц хүртэлх хэсгийг хөнгөлсөн гэж үзэв (халаалтын 60% шөнө). Бодит зардал байшингийн агаар нэвчилт, халаагуурын үр ашиг, амьдрах хэв маягаас хамаарна.`, `Method: about ${Math.round(r.hdd)} heating degree-days from monthly mean temperatures for the region. The night-discount option treats night use up to 1,500 kWh a month in November–March as discounted (60% of heating at night). Real costs depend on air leaks, heater efficiency and how you live.`)}</p>
    </section>
  );
}

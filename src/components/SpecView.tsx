'use client';
import { useMemo } from 'react';
import { useEditor } from '@/store/editor';
import { L } from '@/lib/i18n';
import { REGIONS, WALL_SYS, HEATING, WINDOWS, TARGET, defSpec, regionOf, wallR, roofR, floorR, applyRegion, applyWallSys } from '@/lib/specs';
import { STYLES, applyStyle, styleName } from '@/lib/styles';
import { validate, type Issue } from '@/lib/validate';
import { Icon } from './Icon';
import { orientDoorsToExit } from '@/lib/doors';
import HeatCard from './HeatCard';
import { Fn, Footnotes } from './Footnotes';
import { getLang } from '@/lib/i18n';

const card = 'flex flex-col gap-3 rounded-2xl border border-line bg-white p-5 dark:border-line-dark dark:bg-panel-dark';
const sel = 'w-full rounded-xl border border-line bg-paper/60 px-3 py-2.5 text-[15px] font-semibold outline-none focus:ring-2 focus:ring-accent dark:border-line-dark dark:bg-paper-dark';

function Meter({ label, R, target }: { label: string; R: number; target: number }) {
  const ok = R >= target, pct = Math.min(100, (R / (target * 1.5)) * 100);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm"><span className="font-semibold">{label}</span><span><b className={ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-orange-700 dark:text-orange-400'}>R {R.toFixed(2)}</b> <span className="text-xs text-ink-soft dark:text-slate-400">/ {target} m²K/W · U {(1 / R).toFixed(2)}</span></span></div>
      <div className="relative h-2.5 rounded-md bg-paper dark:bg-paper-dark"><i className={`block h-full rounded-md ${ok ? 'bg-emerald-600' : 'bg-orange-500'}`} style={{ width: pct + '%' }} /><i className="absolute top-[-3px] h-4 w-0.5 bg-ink dark:bg-slate-200" style={{ left: (100 / 1.5) + '%' }} title={L('Зорилт', 'Target')} /></div>
    </div>
  );
}

export function useIssues() {
  const p = useEditor((s) => s.project), rev = useEditor((s) => s.rev);
  useEditor((s) => s.lang);
  return useMemo(() => (p ? validate(p) : []), [p, rev]); // eslint-disable-line react-hooks/exhaustive-deps
}

export default function SpecView() {
  const p = useEditor((s) => s.project)!;
  useEditor((s) => s.rev); useEditor((s) => s.lang);
  const mutate = useEditor((s) => s.mutate), st = useEditor.getState();
  const sp = p.spec || defSpec(), rg = regionOf(sp.region), apt = p.meta?.kind === 'apartment';
  const issues = useIssues();
  const setSpec = (k: keyof typeof sp, v: string | number) => mutate((P) => { P.spec = { ...(P.spec || defSpec()), [k]: v }; });
  const go = (i: Issue) => { if (i.floor != null) mutate((P) => { P.cur = i.floor!; }, false); st.setView('plan'); if (i.sel) st.setSel(i.sel); };
  const lvl = { error: ['bg-orange-600', L('Алдаа', 'Problem')], warn: ['bg-amber-500', L('Анхаар', 'Check')], info: ['bg-slate-400', L('Мэдээлэл', 'Note')] } as const;
  const mn = getLang() === 'mn';

  return (
    <div className="absolute inset-0 overflow-auto">
      <div className="mx-auto grid max-w-[1320px] gap-5 p-4 sm:p-7 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="flex min-w-0 flex-col gap-5">
          <section className={card}>
            <div><h2 className="text-[17px] font-extrabold">{L('Загварын хэв маяг', 'Style')}</h2><p className="text-xs text-ink-soft dark:text-slate-400">{L('Нэг товшилтоор дээвэр, фасад, хананы өнгө, шал, тавилгын өнгийг солино. Буцаах (Ctrl+Z) боломжтой.', 'One click sets the roof, facade, wall colours, floors and furniture tones. Undo with Ctrl+Z.')}</p></div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {STYLES.map((s) => (
                <button key={s.key} onClick={() => mutate((P) => applyStyle(P, s.key))} aria-pressed={p.style === s.key}
                  className={`flex flex-col gap-2 rounded-xl border p-3 text-left transition ${p.style === s.key ? 'border-accent ring-2 ring-accent/30' : 'border-line hover:border-accent dark:border-line-dark'}`}>
                  <span className="flex h-7 overflow-hidden rounded-lg">{s.swatch.map((c, i) => <i key={i} className="flex-1" style={{ background: c }} />)}</span>
                  <b className="text-sm">{styleName(s)}</b><span className="text-xs leading-snug text-ink-soft dark:text-slate-400">{mn ? s.dmn : s.den}</span>
                </button>
              ))}
            </div>
          </section>

          {!apt && <section className={card}>
            <div><h2 className="text-[17px] font-extrabold">{L('Барилгын үзүүлэлт — Монгол орны нөхцөл', 'Construction spec — Mongolian conditions')}</h2>
              <p className="text-xs text-ink-soft dark:text-slate-400">{L('Утгууд нь урьдчилсан төлөвлөлтийн жишиг. Хөлдөлтийн гүнийг газрын геотехникийн судалгаагаар, дулаан хамгаалалтыг БНбД 23-02-09-ийн мөрдөгдөж буй хувилбараар баталгаажуулна.', 'Values are indicative for concept design. Confirm frost depth with a geotechnical survey of the site, and thermal protection with the current БНбД 23-02-09.')}</p></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-soft dark:text-slate-400">{L('Байршил', 'Region')}
                <select className={sel} value={rg.key} onChange={(e) => mutate((P) => applyRegion(P, e.target.value))}>{REGIONS.map((r) => <option key={r.key} value={r.key}>{mn ? r.mn : r.en}</option>)}</select></label>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-paper p-3 text-sm dark:bg-paper-dark">
                <span className="flex flex-col"><span className="text-xs text-ink-soft dark:text-slate-400">{L('Хөлдөлтийн гүн', 'Frost depth')}<Fn n={6} /></span><b>{rg.frost.toFixed(1)} m</b></span>
                <span className="flex flex-col"><span className="text-xs text-ink-soft dark:text-slate-400">{L('Тооцооны хүйтэн', 'Design cold')}</span><b>{rg.tMin} °C</b></span>
                <span className="col-span-2 text-xs text-ink-soft dark:text-slate-400">{L('Суурийн гүн', 'Footing depth')}: <b className="text-ink dark:text-slate-100">{p.tech.depth.toFixed(1)} m</b>{rg.permafrost ? <>{' · ' + L('мөнх цэвдэг', 'permafrost')}<Fn n={7} /></> : ''}</span>
              </div>
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-soft dark:text-slate-400 sm:col-span-2">{L('Гадна хананы систем', 'Exterior wall system')}
                <select className={sel} value={sp.wallSys} onChange={(e) => mutate((P) => applyWallSys(P, e.target.value))}>{WALL_SYS.map((w) => <option key={w.key} value={w.key}>{mn ? w.mn : w.en}</option>)}</select>
                <span className="font-normal">{L('Сонгоход хананы үеүд, гадна хананы зузаан, м² үнэ шинэчлэгдэнэ.', 'Choosing one updates the wall layers, exterior wall thickness and price per m².')}</span></label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-soft dark:text-slate-400">{L('Дээврийн дулаалга (чулуун хөвөн)', 'Roof insulation (mineral wool)')}
                <select className={sel} value={sp.roofIns} onChange={(e) => setSpec('roofIns', +e.target.value)}>{[150, 200, 250, 300].map((v) => <option key={v} value={v}>{v} mm</option>)}</select></label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-soft dark:text-slate-400">{L('Шалны дулаалга (XPS)', 'Floor insulation (XPS)')}
                <select className={sel} value={sp.floorIns} onChange={(e) => setSpec('floorIns', +e.target.value)}>{[50, 100, 150].map((v) => <option key={v} value={v}>{v} mm</option>)}</select></label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-soft dark:text-slate-400">{L('Цонх', 'Windows')}
                <select className={sel} value={sp.window} onChange={(e) => setSpec('window', e.target.value)}>{WINDOWS.map((w) => <option key={w[0]} value={w[0]}>{mn ? w[1] : w[2]} · U {w[3]}</option>)}</select></label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-soft dark:text-slate-400">{L('Халаалт', 'Heating')}
                <select className={sel} value={sp.heating} onChange={(e) => setSpec('heating', e.target.value)}>{HEATING.map((h) => <option key={h[0]} value={h[0]}>{mn ? h[1] : h[2]}</option>)}</select></label>
            </div>
            <div className="flex flex-col gap-3 border-t border-line pt-3 dark:border-line-dark">
              <Meter label={L('Гадна хана', 'Exterior wall')} R={wallR(p.tech.layers)} target={TARGET.wallR} />
              <Meter label={L('Дээвэр / тааз', 'Roof / ceiling')} R={roofR(sp.roofIns)} target={TARGET.roofR} />
              <Meter label={L('1-р давхрын шал', 'Ground floor')} R={floorR(sp.floorIns)} target={TARGET.floorR} />
              <p className="text-xs text-ink-soft dark:text-slate-400"><Fn n={5} /> {L('R — дулааны эсэргүүцэл (их байх тусам дулаан). Босоо шугам — GerPrint-ийн зорилтот утга.', 'R — thermal resistance (higher is warmer). The vertical line is GerPrint\'s target value.')}</p>
            </div>
          </section>}

          <HeatCard />
          <section className={card}>
            <h2 className="text-[17px] font-extrabold">{L('Хэмжих нэгж', 'Units')}</h2>
            <div className="flex w-fit gap-1 rounded-xl bg-paper p-1 dark:bg-paper-dark">
              {(['metric', 'imperial'] as const).map((u) => <button key={u} onClick={() => mutate((P) => { P.opts.units = u; })} aria-pressed={(p.opts.units || 'metric') === u} className={`rounded-lg px-4 py-2 text-sm font-bold ${(p.opts.units || 'metric') === u ? 'bg-white shadow-sm dark:bg-panel-dark' : 'text-ink-soft dark:text-slate-400'}`}>{u === 'metric' ? L('Метр (м, см)', 'Metric (m, cm)') : L('Фут, инч', 'Imperial (ft, in)')}</button>)}
            </div>
            <p className="text-xs text-ink-soft dark:text-slate-400">{L('Зураг, талбай, оруулах талбарууд сонгосон нэгжээр харагдана. Техникийн зураг мм-ээр хэвээр.', 'Plan labels, areas and input fields follow this setting. Technical sheets stay in mm.')}</p>
          </section>
          <Footnotes ids={[1, 2, 3, 4, 5, 6, 7, 9]} />
        </div>

        <aside className={card + ' h-fit'}>
          <div className="flex items-center justify-between gap-2"><h2 className="text-[17px] font-extrabold">{L('Төлөвлөгөөний шалгалт', 'Plan checks')}</h2>
            <span className="flex gap-1.5 text-xs font-bold">{(['error', 'warn', 'info'] as const).map((k) => { const n = issues.filter((i) => i.level === k).length; return n ? <span key={k} className="flex items-center gap-1"><i className={`h-2.5 w-2.5 rounded-full ${lvl[k][0]}`} />{n}</span> : null; })}</span></div>
          {issues.some((i) => /exit|гарах зүг/.test(i.msg)) && <button onClick={() => { let n = 0; mutate((P) => { n = orientDoorsToExit(P); }); st.showToast(L(`${n} хаалгыг гарах зүг рүү эргүүллээ`, `${n} doors now open toward the exit`)); }} className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-accent px-4 font-bold text-white hover:bg-accent-dark"><Icon n="door" size={18} />{L('Бүх хаалгыг гарах зүг рүү онгойлгох', 'Make all doors open toward the exit')}</button>}
          {!issues.length && <p className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"><Icon n="sel" size={18} />{L('Илэрсэн асуудал алга.', 'No issues found.')}</p>}
          <ul className="flex flex-col gap-1.5">
            {issues.map((i, k) => (
              <li key={k}><button onClick={() => go(i)} disabled={i.floor == null && !i.sel} className="flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm hover:bg-paper disabled:hover:bg-transparent dark:hover:bg-paper-dark">
                <i className={`mt-1.5 h-2.5 w-2.5 flex-none rounded-full ${lvl[i.level][0]}`} aria-label={lvl[i.level][1]} />
                <span className="flex-1">{i.msg}</span>
                {(i.floor != null || i.sel) && <Icon n="chev" size={16} />}
              </button></li>
            ))}
          </ul>
          <p className="text-xs leading-relaxed text-ink-soft dark:text-slate-400">{L('Энэ бол туслах шалгалт — норм, дүрмийн бүрэн хяналт биш. Барихын өмнө мэргэжлийн архитектор, инженерээр хянуулна уу.', 'These are helper checks, not a full code review. Have a licensed architect and engineer review before building.')}</p>
        </aside>
      </div>
    </div>
  );
}

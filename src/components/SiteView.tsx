'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useEditor } from '@/store/editor';
import { L } from '@/lib/i18n';
import { SITE_ITEMS, siteProto, siteName, defaultSite, checkSite, itemBox } from '@/lib/site';
import { uid } from '@/lib/geometry';
import type { Site } from '@/lib/types';
import { Icon } from './Icon';

const panel = 'flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 dark:border-line-dark dark:bg-panel-dark';

/** Plot planner: fence, house, ger, toilet, well and other outbuildings with distance checks */
/** change the plot size from its top-left corner; the gate and anything on the right / bottom fence moves along */
function resizeSite(S: Site, w: number, d: number) {
  const dw = w - S.w, dd = d - S.d;
  for (const it of S.items) { if (Math.abs(it.x - (S.x0 + S.w)) < .8) it.x += dw; if (Math.abs(it.y - (S.y0 + S.d)) < .8) it.y += dd; }
  S.w = w; S.d = d;
}

export default function SiteView() {
  const p = useEditor((s) => s.project)!, rev = useEditor((s) => s.rev);
  useEditor((s) => s.lang);
  const mutate = useEditor((s) => s.mutate), begin = useEditor((s) => s.begin), end = useEditor((s) => s.end);
  const [sel, setSel] = useState<string | null>(null);
  const svg = useRef<SVGSVGElement>(null), drag = useRef<{ id: string; dx: number; dy: number; moved: boolean; o?: { x0: number; y0: number; w: number; d: number; px: number; py: number; its: Record<string, [number, number]> } } | null>(null), frozen = useRef<string | null>(null);
  useEffect(() => { if (!p.site) mutate((P) => { P.site = defaultSite(P); }, false); }, [p.site, mutate]);
  const site = p.site;
  const issues = useMemo(() => (site ? checkSite(p, site) : []), [p, rev, site]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!site) return null;
  const M = 3, vb = frozen.current || `${site.x0 - M} ${site.y0 - M - 1} ${site.w + 2 * M} ${site.d + 2 * M + 1}`;
  const pt = (e: { clientX: number; clientY: number }) => { const s = svg.current!, m = s.getScreenCTM()!.inverse(), q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return [q.x, q.y]; };
  const snap = (v: number) => Math.round(v * 10) / 10;
  const down = (e: React.PointerEvent, id: string | 'plot') => {
    e.stopPropagation(); (e.target as Element).setPointerCapture?.(e.pointerId);
    const [x, y] = pt(e), it = id === 'plot' ? null : site.items.find((i) => i.id === id);
    drag.current = { id, dx: x - (it ? it.x : site.x0), dy: y - (it ? it.y : site.y0), moved: false };
    if (id.startsWith('h:')) { drag.current.o = { x0: site.x0, y0: site.y0, w: site.w, d: site.d, px: x, py: y, its: Object.fromEntries(site.items.map((i) => [i.id, [i.x, i.y]])) }; frozen.current = vb; }
    if (id !== 'plot' && !id.startsWith('h:')) setSel(id); else setSel(null);
    begin();
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return; const [x, y] = pt(e); d.moved = true;
    if (d.o) { const o = d.o, h = d.id.slice(2), dx = x - o.px, dy = y - o.py, MIN = 4;
      mutate((P) => { const S = P.site as Site;
        if (h.includes('e')) S.w = Math.max(MIN, snap(o.w + dx));
        if (h.includes('w')) { const w = Math.max(MIN, snap(o.w - dx)); S.x0 = snap(o.x0 + o.w - w); S.w = w; }
        if (h.includes('s')) S.d = Math.max(MIN, snap(o.d + dy));
        if (h.includes('n')) { const dd = Math.max(MIN, snap(o.d - dy)); S.y0 = snap(o.y0 + o.d - dd); S.d = dd; }
        // things standing on a moved fence line (the gate) move with it
        for (const it of S.items) { const [ix, iy] = o.its[it.id] || [it.x, it.y], near = (a: number, b: number) => Math.abs(a - b) < .8;
          it.x = near(ix, o.x0 + o.w) && h.includes('e') ? ix + (S.w - o.w) : near(ix, o.x0) && h.includes('w') ? ix + (S.x0 - o.x0) : ix;
          it.y = near(iy, o.y0 + o.d) && h.includes('s') ? iy + (S.d - o.d) : near(iy, o.y0) && h.includes('n') ? iy + (S.y0 - o.y0) : iy; } }, false); return; }
    mutate((P) => { const S = P.site as Site; if (d.id === 'plot') { S.x0 = snap(x - d.dx); S.y0 = snap(y - d.dy); } else { const it = S.items.find((i) => i.id === d.id); if (it) { it.x = snap(x - d.dx); it.y = snap(y - d.dy); } } }, false);
  };
  const up = () => { const d = drag.current; drag.current = null; if (frozen.current) { frozen.current = null; } if (d) end(d.moved); };
  const add = (type: string) => { const s = siteProto(type)!, id = uid(); mutate((P) => { const S = P.site as Site; S.items.push({ id, type, x: snap(S.x0 + S.w / 2), y: snap(S.y0 + 3 + s.d / 2), w: s.w, d: s.d, rot: 0 }); }); setSel(id); };
  const cur = site.items.find((i) => i.id === sel);
  const bad = issues.filter((i) => !i.ok), area = site.w * site.d;
  const num = (label: string, v: number, on: (n: number) => void) => (
    <label className="flex flex-col gap-1 text-xs font-semibold text-ink-soft dark:text-slate-400">{label}
      <span className="flex items-center rounded-xl border border-line bg-paper/60 px-2.5 dark:border-line-dark dark:bg-paper-dark"><input type="number" step={.5} defaultValue={v} key={label + rev} onBlur={(e) => { const n = parseFloat(e.target.value); if (isFinite(n) && n >= 4 && n <= 500 && n !== v) on(Math.round(n * 10) / 10); }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} className="w-full bg-transparent py-2 text-[15px] font-semibold text-ink outline-none dark:text-slate-100" /><span className="text-xs">m</span></span></label>);
  const g = p.floors[0];
  return (
    <div className="absolute inset-0 overflow-auto">
      <div className="grid gap-4 p-3 sm:p-5 lg:grid-cols-[280px_minmax(0,1fr)_320px]">
        <aside className={panel + ' h-fit'}>
          <h2 className="text-[17px] font-extrabold">{L('Хашаа', 'Plot')}</h2>
          <div className="grid grid-cols-2 gap-2">
            {num(L('Өргөн', 'Width'), site.w, (n) => mutate((P) => resizeSite(P.site as Site, n, (P.site as Site).d)))}
            {num(L('Гүн', 'Depth'), site.d, (n) => mutate((P) => resizeSite(P.site as Site, (P.site as Site).w, n)))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {([[20, 25], [25, 28], [30, 33], [35, 40]] as const).map(([w, d]) => (
              <button key={w + 'x' + d} onClick={() => mutate((P) => resizeSite(P.site as Site, w, d))} className={'rounded-lg border px-2 py-1 text-xs font-semibold ' + (site.w === w && site.d === d ? 'border-accent bg-accent-soft text-accent-dark' : 'border-line hover:bg-paper dark:border-line-dark dark:hover:bg-paper-dark')}>{w}×{d} · {Math.round(w * d)} м²</button>))}
          </div>
          <p className="text-[11px] leading-5 text-ink-soft dark:text-slate-400">{L('Тоо оруулаад Enter дарна, эсвэл зураг дээрх хашааны ирмэг, булангийн цэгийг чирж хэмжээг өөрчилнө.', 'Type a size and press Enter, or drag the fence edges and corner dots on the drawing.')}</p>
          <p className="text-sm">{L('Талбай', 'Area')}: <b>{area.toFixed(0)} m²</b> · {(area / 10000).toFixed(3)} {L('га', 'ha')}</p>
          <button onClick={() => mutate((P) => { P.site = defaultSite(P); })} className="rounded-xl border border-line px-3 py-2 text-sm font-bold hover:bg-paper dark:border-line-dark dark:hover:bg-paper-dark">{L('Анхны байдалд оруулах', 'Reset plot')}</button>
          <span className="text-xs font-semibold text-ink-soft dark:text-slate-400">{L('Нэмэх', 'Add')}</span>
          <div className="grid grid-cols-2 gap-1.5">
            {SITE_ITEMS.map((s) => <button key={s.type} onClick={() => add(s.type)} className="flex items-center gap-2 rounded-xl border border-line px-2 py-2 text-left text-[13px] font-semibold hover:border-accent dark:border-line-dark"><i className={`h-4 w-4 flex-none border border-black/20 ${s.round ? 'rounded-full' : 'rounded-sm'}`} style={{ background: s.color }} />{L(s.mn, s.en)}</button>)}
          </div>
          {cur && <div className="flex flex-col gap-2 border-t border-line pt-3 dark:border-line-dark">
            <b>{siteName(cur.type)}</b>
            <div className="grid grid-cols-2 gap-2">
              {num(L('Өргөн', 'Width'), cur.w, (n) => mutate((P) => { const it = (P.site as Site).items.find((i) => i.id === cur.id); if (it) it.w = n; }))}
              {num(L('Гүн', 'Depth'), cur.d, (n) => mutate((P) => { const it = (P.site as Site).items.find((i) => i.id === cur.id); if (it) it.d = n; }))}
            </div>
            <div className="flex gap-2">
              <button onClick={() => mutate((P) => { const it = (P.site as Site).items.find((i) => i.id === cur.id); if (it) it.rot = (it.rot + 90) % 360; })} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-line py-2 text-sm font-bold dark:border-line-dark"><Icon n="rot" size={16} />90°</button>
              <button onClick={() => { mutate((P) => { const S = P.site as Site; S.items = S.items.filter((i) => i.id !== cur.id); }); setSel(null); }} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 py-2 text-sm font-bold text-orange-800 dark:border-orange-900 dark:bg-orange-950/40 dark:text-orange-300"><Icon n="trash" size={16} />{L('Устгах', 'Delete')}</button>
            </div>
          </div>}
        </aside>

        <div className="min-w-0 rounded-2xl border border-line bg-[#eef3e6] dark:border-line-dark dark:bg-[#18221a]">
          <svg ref={svg} viewBox={vb} className="h-[min(78vh,760px)] w-full touch-none select-none" onPointerMove={move} onPointerUp={up} onPointerLeave={up} onPointerDown={() => setSel(null)} role="img" aria-label={L('Хашааны төлөвлөгөө', 'Plot plan')}>
            <rect x={site.x0} y={site.y0} width={site.w} height={site.d} fill="#dfe9cf" stroke="#6b4f3a" strokeWidth={.22} strokeDasharray=".8 .3" onPointerDown={(e) => down(e, 'plot')} style={{ cursor: 'move' }} />
            <text x={site.x0 + site.w / 2} y={site.y0 - .6} fontSize={.8} textAnchor="middle" fill="#444">{site.w.toFixed(1)} m</text>
            <text x={site.x0 - .7} y={site.y0 + site.d / 2} fontSize={.8} textAnchor="middle" fill="#444" transform={`rotate(-90 ${site.x0 - .7} ${site.y0 + site.d / 2})`}>{site.d.toFixed(1)} m</text>
            {/* house */}
            {g && <g pointerEvents="none">{g.rooms.map((r) => <polygon key={r.id} points={r.points.map((q) => q.join(',')).join(' ')} fill={r.floor} fillOpacity={.8} />)}
              {g.walls.map((w) => <line key={w.id} x1={w.x1} y1={w.y1} x2={w.x2} y2={w.y2} stroke={w.height > 1.5 ? '#202932' : '#8a6446'} strokeWidth={Math.max(.1, w.thickness)} strokeLinecap="square" />)}</g>}
            {/* items */}
            {site.items.map((it) => { const s = siteProto(it.type), b = itemBox(it), on = sel === it.id, col = s?.color || '#ccc', cx = it.x, cy = it.y; return (
              <g key={it.id} onPointerDown={(e) => down(e, it.id)} style={{ cursor: 'grab' }}>
                {s?.round ? <ellipse cx={cx} cy={cy} rx={(b.x1 - b.x0) / 2} ry={(b.y1 - b.y0) / 2} fill={col} stroke={on ? '#2f6fed' : '#333'} strokeWidth={on ? .2 : .08} />
                  : <rect x={b.x0} y={b.y0} width={b.x1 - b.x0} height={b.y1 - b.y0} rx={.15} fill={col} fillOpacity={it.type === 'garden' || it.type === 'car' || it.type === 'play' ? .8 : 1} stroke={on ? '#2f6fed' : '#333'} strokeWidth={on ? .2 : .08} strokeDasharray={it.type === 'car' || it.type === 'play' ? '.4 .25' : undefined} />}
                {it.type === 'ger' && <><circle cx={cx} cy={cy} r={.5} fill="#c4572e" />{Array.from({ length: 12 }, (_, k) => <line key={k} x1={cx + Math.cos(k * Math.PI / 6) * .5} y1={cy + Math.sin(k * Math.PI / 6) * .5} x2={cx + Math.cos(k * Math.PI / 6) * 3} y2={cy + Math.sin(k * Math.PI / 6) * 3} stroke="#c9a27a" strokeWidth={.05} />)}</>}
                {it.type === 'tree' && <circle cx={cx} cy={cy} r={.25} fill="#6b4f3a" />}
                <text x={cx} y={b.y1 + .65} fontSize={.55} textAnchor="middle" fontWeight={700} fill="#202932" stroke="#fff" strokeWidth={.12} paintOrder="stroke" pointerEvents="none">{siteName(it.type)}</text>
              </g>); })}
            {/* failed distances */}
            {bad.filter((i) => i.ids.length > 1).map((i, k) => <g key={k} pointerEvents="none"><line x1={i.p[0]} y1={i.p[1]} x2={i.q[0]} y2={i.q[1]} stroke="#d9480f" strokeWidth={.12} strokeDasharray=".35 .2" /><text x={(i.p[0] + i.q[0]) / 2} y={(i.p[1] + i.q[1]) / 2 - .25} fontSize={.6} textAnchor="middle" fill="#d9480f" fontWeight={700} stroke="#fff" strokeWidth={.12} paintOrder="stroke">{i.d.toFixed(1)} / {i.min} m</text></g>)}
            <g transform={`translate(${site.x0 + site.w + 1.6} ${site.y0 + 1})`}><circle r={1} fill="#fff" stroke="#333" strokeWidth={.06} /><path d="M0 -.85 L.35 .5 L0 .25 L-.35 .5Z" fill="#202932" /><text y={-1.25} fontSize={.6} textAnchor="middle" fontWeight={700}>{L('Х', 'N')}</text></g>
                      {([['n', site.x0 + site.w / 2, site.y0, 'ns-resize'], ['s', site.x0 + site.w / 2, site.y0 + site.d, 'ns-resize'], ['w', site.x0, site.y0 + site.d / 2, 'ew-resize'], ['e', site.x0 + site.w, site.y0 + site.d / 2, 'ew-resize'],
              ['nw', site.x0, site.y0, 'nwse-resize'], ['se', site.x0 + site.w, site.y0 + site.d, 'nwse-resize'], ['ne', site.x0 + site.w, site.y0, 'nesw-resize'], ['sw', site.x0, site.y0 + site.d, 'nesw-resize']] as const).map(([h, x, y, cur]) => (
              <g key={h} onPointerDown={(e) => down(e, 'h:' + h)} style={{ cursor: cur }}>
                <circle cx={x} cy={y} r={1.1} fill="transparent" />
                {h.length === 1 ? <rect x={x - (h === 'n' || h === 's' ? .7 : .22)} y={y - (h === 'n' || h === 's' ? .22 : .7)} width={h === 'n' || h === 's' ? 1.4 : .44} height={h === 'n' || h === 's' ? .44 : 1.4} rx={.15} fill="#fff" stroke="#2f6fed" strokeWidth={.1} />
                  : <circle cx={x} cy={y} r={.38} fill="#fff" stroke="#2f6fed" strokeWidth={.12} />}
              </g>))}
          </svg>
        </div>

        <aside className={panel + ' h-fit'}>
          <div className="flex items-center justify-between"><h2 className="text-[17px] font-extrabold">{L('Зайн шалгалт', 'Distance checks')}</h2><span className={`text-sm font-bold ${bad.length ? 'text-orange-700 dark:text-orange-400' : 'text-emerald-700 dark:text-emerald-400'}`}>{bad.length ? L(`${bad.length} асуудал`, `${bad.length} problems`) : L('Зүгээр', 'OK')}</span></div>
          <ul className="flex flex-col gap-1.5">{issues.map((i, k) => <li key={k} className="flex items-start gap-2 text-sm"><i className={`mt-1.5 h-2.5 w-2.5 flex-none rounded-full ${i.ok ? 'bg-emerald-600' : 'bg-orange-600'}`} /><button className="text-left" onClick={() => setSel(i.ids.find((x) => x !== 'house') || null)}>{i.msg}</button></li>)}</ul>
          {!issues.length && <p className="text-sm text-ink-soft dark:text-slate-400">{L('Жорлон, худаг, гэр, саун зэргийг нэмбэл зайг шалгана.', 'Add a toilet, well, ger or sauna to check distances.')}</p>}
          <p className="text-xs leading-relaxed text-ink-soft dark:text-slate-400">{L('Зайн утгууд нь эрүүл ахуй, галын аюулгүй байдлын ерөнхий зөвлөмжид суурилсан ойролцоо утга. Дүүрэг, хорооныхоо газар зохион байгуулалт, ариун цэврийн шаардлагыг заавал лавлана уу. Чирж байрлуулна, хоосон талбайг чирвэл хашаа хөдөлнө.', 'Distances are indicative, from general hygiene and fire-safety guidance. Check your district and khoroo land and sanitation rules. Drag items to move them; drag the empty plot to move the fence.')}</p>
        </aside>
      </div>
    </div>
  );
}

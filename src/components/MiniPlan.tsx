import type { Project } from '@/lib/types';
import { floorBounds, opGeom, centroid, toWorldI } from '@/lib/geometry';

/** Small static SVG preview of one floor (doors and windows as gaps; `detail` adds furniture and room names) */
export function MiniPlan({ p, w = 220, h = 140, floor = 0, detail = false }: { p: Project; w?: number; h?: number; floor?: number; detail?: boolean }) {
  const f = p.floors[floor] || p.floors[0]; const b = f && floorBounds(f);
  if (!b) return <svg width={w} height={h} aria-hidden="true" style={{ maxWidth: '100%', height: 'auto' }}><rect x="20" y="20" width={w - 40} height={h - 40} fill="none" stroke="#c5ccd3" strokeDasharray="6 5" rx="6" /></svg>;
  const s = Math.min((w - 20) / b.w, (h - 20) / b.h), ox = (w - b.w * s) / 2 - b.x0 * s, oy = (h - b.h * s) / 2 - b.y0 * s, X = (x: number) => ox + x * s, Y = (y: number) => oy + y * s;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" style={{ maxWidth: '100%', height: 'auto' }}>
      {f.rooms.map((r) => <polygon key={r.id} points={r.points.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ')} fill={r.floor} />)}
      {detail && f.items.filter((it) => it.type !== 'rug').map((it) => <polygon key={it.id} points={[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => toWorldI(it, a * it.w / 2, c * it.d / 2)).map(([x, y]) => `${X(x)},${Y(y)}`).join(' ')} fill="#fff" fillOpacity=".55" stroke="#6b7680" strokeWidth=".6" />)}
      {f.walls.map((wl) => <line key={wl.id} x1={X(wl.x1)} y1={Y(wl.y1)} x2={X(wl.x2)} y2={Y(wl.y2)} stroke="#202932" strokeWidth={Math.max(1.5, wl.thickness * s)} strokeLinecap="square" />)}
      {f.openings.map((o) => { const g = opGeom(f, o); if (!g) return null; const hw = o.width / 2; return <line key={o.id} x1={X(g.cx - g.ux * hw)} y1={Y(g.cy - g.uy * hw)} x2={X(g.cx + g.ux * hw)} y2={Y(g.cy + g.uy * hw)} stroke={o.type === 'window' ? '#9cc7e6' : '#fbfcfd'} strokeWidth={Math.max(1.5, g.w.thickness * s) + .5} />; })}
      {detail && f.rooms.map((r) => { const [cx, cy] = centroid(r.points); return <text key={r.id} x={X(cx)} y={Y(cy)} fontSize={Math.max(8, Math.min(12, s * .32))} textAnchor="middle" fontWeight="700" fill="#202932" stroke="#fff" strokeWidth="2.5" paintOrder="stroke">{r.name.length > 18 ? r.name.slice(0, 17) + '…' : r.name}</text>; })}
    </svg>
  );
}

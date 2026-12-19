import type { Project } from '@/lib/types';
import { floorBounds } from '@/lib/geometry';

/** Small static SVG preview of a project's current floor */
export function MiniPlan({ p, w = 220, h = 140 }: { p: Project; w?: number; h?: number }) {
  const f = p.floors[0]; const b = floorBounds(f);
  if (!b) return <svg width={w} height={h} aria-hidden="true"><rect x="20" y="20" width={w - 40} height={h - 40} fill="none" stroke="#c5ccd3" strokeDasharray="6 5" rx="6" /></svg>;
  const s = Math.min((w - 20) / b.w, (h - 20) / b.h), ox = (w - b.w * s) / 2 - b.x0 * s, oy = (h - b.h * s) / 2 - b.y0 * s;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" style={{ maxWidth: '100%', height: 'auto' }}>
      {f.rooms.map((r) => <polygon key={r.id} points={r.points.map(([x, y]) => `${ox + x * s},${oy + y * s}`).join(' ')} fill={r.floor} />)}
      {f.walls.map((wl) => <line key={wl.id} x1={ox + wl.x1 * s} y1={oy + wl.y1 * s} x2={ox + wl.x2 * s} y2={oy + wl.y2 * s} stroke="#202932" strokeWidth={Math.max(1.5, wl.thickness * s)} strokeLinecap="square" />)}
    </svg>
  );
}

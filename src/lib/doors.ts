// Door swing toward the way out: every door opens into the room that is closer to an exit
// (the outside on the ground floor, the stairs on upper floors). Exterior doors open outward.
import type { Floor, Opening, Project } from './types';
import { inPoly, opGeom } from './geometry';
import { isStair, stairPoly } from './project';
import { roomKind } from './styles';

function sides(f: Floor, o: Opening) {
  const g = opGeom(f, o); if (!g) return null;
  const d = g.w.thickness / 2 + .25, P = [g.cx + g.nx * d, g.cy + g.ny * d], N = [g.cx - g.nx * d, g.cy - g.ny * d];
  // a veranda or terrace counts as outside
  const idx = (x: number, y: number) => f.rooms.findIndex((r) => roomKind(r.name) !== 'veranda' && inPoly(x, y, r.points));
  const pos = idx(P[0], P[1]), neg = idx(N[0], N[1]);
  return { pos, neg };
}

/** Distance (in doors) from each room to the exit; -1 = not reachable */
export function exitDistances(p: Project, fi: number): number[] {
  const f = p.floors[fi], n = f.rooms.length, dist = new Array(n).fill(-1), q: number[] = [];
  const doors = f.openings.filter((o) => o.type === 'door').map((o) => ({ o, s: sides(f, o) })).filter((d) => d.s);
  if (fi === 0) { for (const d of doors) { const { pos, neg } = d.s!; if (pos >= 0 && neg < 0 && dist[pos] < 0) { dist[pos] = 0; q.push(pos); } if (neg >= 0 && pos < 0 && dist[neg] < 0) { dist[neg] = 0; q.push(neg); } } }
  // stairs: the rooms holding stairs (to the floor below / above) count as exits on upper floors
  const stairPts: number[][] = [];
  if (fi > 0) for (const it of p.floors[fi - 1].items) if (isStair(it)) stairPts.push(...stairPoly(it));
  if (fi > 0) for (const it of f.items) if (isStair(it)) stairPts.push([it.x, it.y]);
  if (fi > 0) f.rooms.forEach((r, i) => { if (dist[i] < 0 && stairPts.some(([x, y]) => inPoly(x, y, r.points))) { dist[i] = 0; q.push(i); } });
  while (q.length) {
    const a = q.shift()!;
    for (const d of doors) { const { pos, neg } = d.s!; const b = pos === a ? neg : neg === a ? pos : -2; if (b >= 0 && dist[b] < 0) { dist[b] = dist[a] + 1; q.push(b); } }
  }
  return dist;
}

/** The flip bit-2 value that makes this door swing toward the exit, or null if it cannot be decided */
export function exitSwing(p: Project, fi: number, o: Opening, dist = exitDistances(p, fi)): number | null {
  const s = sides(p.floors[fi], o); if (!s) return null;
  const { pos, neg } = s;
  if (pos < 0 && neg >= 0) return 0;          // outside is on +n → swing out
  if (neg < 0 && pos >= 0) return 2;          // outside is on −n
  if (pos < 0 || neg < 0) return null;
  const dp = dist[pos], dn = dist[neg]; if (dp < 0 || dn < 0 || dp === dn) return null;
  return dp < dn ? 0 : 2;                      // swing into the room nearer the exit
}

/** Turns every door toward the exit. Returns how many doors changed. Mutates the project. */
export function orientDoorsToExit(p: Project): number {
  let n = 0;
  p.floors.forEach((f, fi) => {
    const dist = exitDistances(p, fi);
    for (const o of f.openings) { if (o.type !== 'door' || o.width >= 2) continue; const want = exitSwing(p, fi, o, dist); if (want == null) continue; if ((o.flip & 2) !== want) { o.flip = (o.flip & 1) | want; n++; } }
  });
  return n;
}

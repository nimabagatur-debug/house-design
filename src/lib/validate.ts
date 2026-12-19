// Plan checks. Rules of thumb for concept design, not a code compliance review.
import type { Project, Sel } from './types';
import { L } from './i18n';
import { distSeg, inPoly, polyArea, toLocal, wallBounds, wv, opGeom } from './geometry';
import { isStair, stairInfo, baseOf } from './project';
import { roomKind } from './styles';
import { TARGET, wallR, roofR, floorR, defSpec, regionOf, WINDOWS } from './specs';
import { fmtArea, fmtLen } from './units';
import { exitDistances, exitSwing } from './doors';

export type Level = 'error' | 'warn' | 'info';
export interface Issue { level: Level; msg: string; floor?: number; sel?: Sel }

export function validate(p: Project): Issue[] {
  const out: Issue[] = [], add = (level: Level, msg: string, floor?: number, sel?: Sel) => out.push({ level, msg, floor, sel });
  const apt = p.meta?.kind === 'apartment';
  p.floors.forEach((f, fi) => {
    const fl = p.floors.length > 1 ? f.name + ': ' : '';
    if (!f.walls.length) { add('info', fl + L('Хана зураагүй байна.', 'No walls drawn yet.'), fi); return; }
    // walls ending in the air
    const ends = new Map<string, number>(), key = (x: number, y: number) => `${Math.round(x * 50)},${Math.round(y * 50)}`;
    for (const w of f.walls) for (const k of [key(w.x1, w.y1), key(w.x2, w.y2)]) ends.set(k, (ends.get(k) || 0) + 1);
    for (const w of f.walls) {
      const v = wv(w); if (v.L < .3) add('warn', fl + L(`Хэт богино хана (${fmtLen(v.L)}).`, `Very short wall (${fmtLen(v.L)}).`), fi, { kind: 'wall', id: w.id });
      for (const [x, y] of [[w.x1, w.y1], [w.x2, w.y2]]) {
        if ((ends.get(key(x, y)) || 0) > 1) continue;
        const touches = f.walls.some((o) => o !== w && distSeg(x, y, o.x1, o.y1, o.x2, o.y2).d < o.thickness / 2 + .02);
        if (!touches && w.height > 1.5) { add('warn', fl + L('Хананы үзүүр юунд ч холбогдоогүй.', 'A wall end is not connected to anything.'), fi, { kind: 'wall', id: w.id }); break; }
      }
      if (w.height < 2.4 && w.height > 1.5) add('warn', fl + L(`Таазны өндөр ${fmtLen(w.height)} — 2.5 м-ээс багагүй байх нь зүйтэй.`, `Ceiling height ${fmtLen(w.height)} — aim for at least 2.5 m.`), fi, { kind: 'wall', id: w.id });
    }
    // rooms
    const doorsOf = (pts: [number, number][]) => f.openings.filter((o) => o.type === 'door').filter((o) => { const g = opGeom(f, o); if (!g) return false; const n = .25; return inPoly(g.cx + g.nx * n, g.cy + g.ny * n, pts) || inPoly(g.cx - g.nx * n, g.cy - g.ny * n, pts); });
    const winOf = (pts: [number, number][]) => f.openings.filter((o) => o.type === 'window').filter((o) => { const g = opGeom(f, o); if (!g) return false; const n = .3; return inPoly(g.cx + g.nx * n, g.cy + g.ny * n, pts) || inPoly(g.cx - g.nx * n, g.cy - g.ny * n, pts); });
    const hasStairBelow = fi > 0 && p.floors[fi - 1].items.some(isStair);
    for (const r of f.rooms) {
      const A = Math.abs(polyArea(r.points)), k = roomKind(r.name), s: Sel = { kind: 'room', id: r.id };
      if (k === 'veranda') continue;
      if (!doorsOf(r.points).length && !(k === 'hall' && hasStairBelow)) add('error', fl + L(`«${r.name}» өрөөнд хаалга алга.`, `“${r.name}” has no door.`), fi, s);
      const win = winOf(r.points), wa = win.reduce((a, o) => a + o.width * o.height, 0);
      if ((k === 'living' || k === 'bed' || k === 'kitchen' || k === 'office') && !win.length) add('error', fl + L(`«${r.name}» өрөөнд цонх алга — амьдрах өрөөнд байгалийн гэрэл шаардлагатай.`, `“${r.name}” has no window — living rooms need daylight.`), fi, s);
      else if ((k === 'living' || k === 'bed') && wa < A / 8) add('warn', fl + L(`«${r.name}»: цонхны талбай ${wa.toFixed(1)} м² — шалны 1/8 (${(A / 8).toFixed(1)} м²)-аас бага.`, `“${r.name}”: window area ${wa.toFixed(1)} m² is below 1/8 of the floor (${(A / 8).toFixed(1)} m²).`), fi, s);
      if (k === 'bed' && A < 8) add('warn', fl + L(`«${r.name}» ${fmtArea(A)} — унтлагын өрөө 8 м²-ээс багагүй байх нь зүйтэй.`, `“${r.name}” is ${fmtArea(A)} — bedrooms should be at least 8 m².`), fi, s);
      if (k === 'living' && A < 12) add('warn', fl + L(`«${r.name}» ${fmtArea(A)} — зочны өрөө жижигдүү.`, `“${r.name}” is ${fmtArea(A)} — small for a living room.`), fi, s);
      if (k === 'kitchen' && A < 5) add('warn', fl + L(`«${r.name}» ${fmtArea(A)} — гал тогоо хэт жижиг.`, `“${r.name}” is ${fmtArea(A)} — very small kitchen.`), fi, s);
      const xs = r.points.map((q) => q[0]), ys = r.points.map((q) => q[1]), mw = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
      if (k === 'hall' && mw < 1.0) add('warn', fl + L(`«${r.name}» өргөн ${fmtLen(mw)} — коридор 1.0 м-ээс нарийн байж болохгүй.`, `“${r.name}” is ${fmtLen(mw)} wide — corridors should be at least 1.0 m.`), fi, s);
      if ((k === 'bed' || k === 'living') && mw < 2.4) add('warn', fl + L(`«${r.name}» өргөн ${fmtLen(mw)} — хэт нарийн.`, `“${r.name}” is only ${fmtLen(mw)} wide.`), fi, s);
    }
    // doors open toward the way out
    const dist = exitDistances(p, fi);
    for (const o of f.openings) if (o.type === 'door' && o.width < 2) { const want = exitSwing(p, fi, o, dist); if (want != null && (o.flip & 2) !== want) add('warn', fl + L('Хаалга гарах зүг рүү онгойхгүй байна.', 'A door does not open toward the exit.'), fi, { kind: 'opening', id: o.id }); }
    if (f.rooms.length && dist.some((d, i) => d < 0 && roomKind(f.rooms[i].name) !== 'veranda')) f.rooms.forEach((r, i) => { if (dist[i] < 0 && roomKind(r.name) !== 'veranda') add('warn', fl + L(`«${r.name}» өрөөнөөс гарах зам алга (хаалгаар холбогдоогүй).`, `“${r.name}” has no way out through doors.`), fi, { kind: 'room', id: r.id }); });
    // doors
    for (const o of f.openings) {
      const sel: Sel = { kind: 'opening', id: o.id };
      if (o.type === 'door' && o.width < .7) add('warn', fl + L(`Хаалганы өргөн ${fmtLen(o.width)} — 0.8 м-ээс багагүй байх нь зүйтэй.`, `Door width ${fmtLen(o.width)} — 0.8 m or more is recommended.`), fi, sel);
      const w = f.walls.find((q) => q.id === o.wallId); if (w && o.sill + o.height > w.height - .05) add('error', fl + L('Нүх хананы өндрөөс давсан.', 'An opening is taller than its wall.'), fi, sel);
    }
    // overlapping items
    const its = f.items.filter((it) => it.type !== 'rug' && !isStair(it));
    for (let i = 0; i < its.length; i++) for (let j = i + 1; j < its.length; j++) {
      const a = its[i], b = its[j], [lx, ly] = toLocal(a, b.x, b.y);
      if (Math.abs(lx) < (a.w + Math.min(b.w, b.d)) / 2 - .1 && Math.abs(ly) < (a.d + Math.min(b.w, b.d)) / 2 - .1) { add('info', fl + L('Хоёр тавилга давхцаж байна.', 'Two furniture items overlap.'), fi, { kind: 'item', id: b.id }); break; }
    }
    // stairs
    if (fi < p.floors.length - 1 && !f.items.some(isStair)) add('error', fl + L('Дээд давхар руу гарах шат алга.', 'No stairs to the floor above.'), fi);
    for (const st of f.items.filter(isStair)) {
      const H = fi < p.floors.length - 1 ? baseOf(p, fi + 1) - baseOf(p, fi) : f.height, { rise } = stairInfo(H);
      if (rise > .19) add('warn', fl + L(`Шатны гишгүүрийн өндөр ${Math.round(rise * 1000)} мм — 180 мм-ээс ихгүй.`, `Stair riser ${Math.round(rise * 1000)} mm — keep it at or under 180 mm.`), fi, { kind: 'item', id: st.id });
      for (const w of f.walls) if (w.height > 1.5) { const d = distSeg(st.x, st.y, w.x1, w.y1, w.x2, w.y2).d; if (d < Math.min(st.w, st.d) / 2 - .1) { add('warn', fl + L('Шат хана дайрч байна.', 'The stairs cross a wall.'), fi, { kind: 'item', id: st.id }); break; } }
    }
    // upper floor overhang
    if (fi > 0) { const a = wallBounds(f), b = wallBounds(p.floors[fi - 1]); if (a && b && (a.x0 < b.x0 - .3 || a.y0 < b.y0 - .3 || a.x1 > b.x1 + .3 || a.y1 > b.y1 + .3)) add('warn', fl + L('Дээд давхар доод давхраасаа гарч байна — консоль хийц, инженерийн тооцоо шаардлагатай.', 'This floor overhangs the floor below — needs a cantilever and engineering.'), fi); }
  });
  // envelope (houses only)
  if (!apt) {
    const sp = p.spec || defSpec(), rg = regionOf(sp.region), Rw = wallR(p.tech.layers), Rr = roofR(sp.roofIns), Rf = floorR(sp.floorIns), wu = WINDOWS.find((w) => w[0] === sp.window)?.[3] ?? 1.6;
    if (Rw < TARGET.wallR) add('warn', L(`Гадна хананы дулаан эсэргүүцэл R=${Rw.toFixed(2)} — зорилт ${TARGET.wallR}. Дулаалгаа зузаалах хэрэгтэй.`, `Exterior wall R=${Rw.toFixed(2)} m²K/W — target ${TARGET.wallR}. Add insulation.`));
    if (Rr < TARGET.roofR) add('warn', L(`Дээвэр/таазны R=${Rr.toFixed(2)} — зорилт ${TARGET.roofR}.`, `Roof/ceiling R=${Rr.toFixed(2)} — target ${TARGET.roofR}.`));
    if (Rf < TARGET.floorR) add('warn', L(`1-р давхрын шалны R=${Rf.toFixed(2)} — зорилт ${TARGET.floorR}.`, `Ground floor R=${Rf.toFixed(2)} — target ${TARGET.floorR}.`));
    if (wu > TARGET.windowU) add('warn', L(`Цонхны U=${wu} — ${TARGET.windowU}-аас бага байх нь зүйтэй.`, `Window U=${wu} — aim for ${TARGET.windowU} or lower.`));
    if (p.tech.depth < rg.frost) add('error', L(`Суурийн гүн ${p.tech.depth} м нь хөлдөлтийн гүн ${rg.frost} м-ээс бага — хөрс хөлдөж суурь өргөгдөнө.`, `Footing depth ${p.tech.depth} m is above the frost depth ${rg.frost} m — frost heave risk.`));
    if (rg.permafrost) add('info', L('Мөнх цэвдэгтэй бүс — суурийн шийдлийг геотехникийн судалгаагаар сонгоно.', 'Permafrost region — choose the foundation from a geotechnical survey.'));
    const ext = p.floors[0]?.walls.filter((w) => w.thickness >= .2) || [];
    if (ext.length && Math.max(...ext.map((w) => w.thickness)) < .3) add('info', L('Зурагт гадна хана 30 см-ээс нимгэн — «Үзүүлэлт» хэсэгт хананы системээ сонгоно уу.', 'Exterior walls in the plan are under 30 cm — pick a wall system under Specs.'));
  }
  const order = { error: 0, warn: 1, info: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

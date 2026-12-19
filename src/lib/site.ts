// Land plot (хашаа) planning: outbuildings on the plot and indicative distance checks.
import type { Project, Site, SiteItem } from './types';
import { L } from './i18n';
import { uid, wallBounds } from './geometry';

export interface SiteProto { type: string; mn: string; en: string; w: number; d: number; color: string; round?: boolean }
export const SITE_ITEMS: SiteProto[] = [
  { type: 'ger', mn: 'Монгол гэр (5 ханатай)', en: 'Ger (5 walls)', w: 6.2, d: 6.2, color: '#f4f1ea', round: true },
  { type: 'toilet', mn: 'Гадна жорлон', en: 'Outdoor toilet', w: 1.3, d: 1.3, color: '#8a6446' },
  { type: 'well', mn: 'Худаг / усны сав', en: 'Well / water tank', w: 1.4, d: 1.4, color: '#3a7fb5', round: true },
  { type: 'sauna', mn: 'Саун, угаалга', en: 'Sauna / bath house', w: 3.5, d: 4, color: '#a47b55' },
  { type: 'garage', mn: 'Гараж (тусдаа)', en: 'Garage (separate)', w: 4, d: 6.5, color: '#9aa0a6' },
  { type: 'shed', mn: 'Агуулах, саравч', en: 'Shed / storage', w: 3, d: 2.5, color: '#b08a62' },
  { type: 'coal', mn: 'Түлшний агуулах', en: 'Fuel store', w: 2, d: 2, color: '#4b4f52' },
  { type: 'greenhouse', mn: 'Хүлэмж', en: 'Greenhouse', w: 3, d: 6, color: '#cfe8d8' },
  { type: 'garden', mn: 'Ногооны талбай', en: 'Vegetable garden', w: 4, d: 6, color: '#a3b86c' },
  { type: 'tree', mn: 'Мод', en: 'Tree', w: 3, d: 3, color: '#5d8a4e', round: true },
  { type: 'play', mn: 'Хүүхдийн тоглоом', en: 'Play area', w: 4, d: 4, color: '#f0b84d' },
  { type: 'car', mn: 'Машины зогсоол', en: 'Car parking', w: 2.6, d: 5, color: '#d7d7d2' },
  { type: 'gate', mn: 'Хашааны хаалга', en: 'Gate', w: 3.5, d: .3, color: '#5c4a3a' },
];
export const siteProto = (t: string) => SITE_ITEMS.find((s) => s.type === t);
export const siteName = (t: string) => { const s = siteProto(t); return s ? L(s.mn, s.en) : t; };

/** House outline on the plot: the ground floor's outer bounds */
export const houseRect = (p: Project) => wallBounds(p.floors[0]);

export function defaultSite(p: Project): Site {
  const b = houseRect(p) || { x0: 0, y0: 0, x1: 8, y1: 8, w: 8, h: 8 };
  const w = Math.max(25, Math.ceil(b.w + 14)), d = Math.max(28, Math.ceil(b.h + 18));
  const x0 = Math.round((b.x0 + b.w / 2 - w / 2) * 2) / 2, y1 = Math.ceil(b.y1 + 6), y0 = y1 - d;
  const it = (type: string, x: number, y: number): SiteItem => { const s = siteProto(type)!; return { id: uid(), type, x, y, w: s.w, d: s.d, rot: 0 }; };
  return { x0, y0, w, d, items: [it('gate', b.x0 + b.w / 2, y1 - .15), it('toilet', x0 + w - 2, y0 + 2), it('coal', x0 + 2, y0 + 2), it('garden', x0 + 4, y0 + 8)] };
}

/** Indicative minimum distances in metres — check the rules of your district / khoroo */
export const RULES: { a: string; b: string; min: number; mn: string; en: string }[] = [
  { a: 'toilet', b: 'well', min: 20, mn: 'Жорлон ба худаг/усны сав хооронд', en: 'Toilet to well / water tank' },
  { a: 'toilet', b: 'house', min: 6, mn: 'Жорлон ба байшин хооронд', en: 'Toilet to house' },
  { a: 'toilet', b: 'ger', min: 6, mn: 'Жорлон ба гэр хооронд', en: 'Toilet to ger' },
  { a: 'toilet', b: 'garden', min: 5, mn: 'Жорлон ба ногооны талбай хооронд', en: 'Toilet to vegetable garden' },
  { a: 'sauna', b: 'house', min: 3, mn: 'Саун ба байшин хооронд (галын аюул)', en: 'Sauna to house (fire)' },
  { a: 'coal', b: 'house', min: 2, mn: 'Түлшний агуулах ба байшин хооронд', en: 'Fuel store to house' },
  { a: 'ger', b: 'house', min: 3, mn: 'Гэр ба байшин хооронд (галын аюул)', en: 'Ger to house (fire)' },
  { a: 'house', b: 'fence', min: 1, mn: 'Байшин ба хашаа хооронд', en: 'House to fence' },
  { a: 'toilet', b: 'fence', min: 1, mn: 'Жорлон ба хашаа хооронд', en: 'Toilet to fence' },
];

export interface Box { x0: number; y0: number; x1: number; y1: number; round?: boolean }
export const itemBox = (it: SiteItem): Box => { const r = (it.rot % 180) !== 0, w = r ? it.d : it.w, d = r ? it.w : it.d; return { x0: it.x - w / 2, y0: it.y - d / 2, x1: it.x + w / 2, y1: it.y + d / 2, round: siteProto(it.type)?.round }; };
export function boxDist(a: Box, b: Box): { d: number; p: [number, number]; q: [number, number] } {
  const dx = Math.max(0, b.x0 - a.x1, a.x0 - b.x1), dy = Math.max(0, b.y0 - a.y1, a.y0 - b.y1);
  const px = dx === 0 ? (Math.max(a.x0, b.x0) + Math.min(a.x1, b.x1)) / 2 : a.x1 < b.x0 ? a.x1 : a.x0, qx = dx === 0 ? px : a.x1 < b.x0 ? b.x0 : b.x1;
  const py = dy === 0 ? (Math.max(a.y0, b.y0) + Math.min(a.y1, b.y1)) / 2 : a.y1 < b.y0 ? a.y1 : a.y0, qy = dy === 0 ? py : a.y1 < b.y0 ? b.y0 : b.y1;
  return { d: Math.hypot(dx, dy), p: [px, py], q: [qx, qy] };
}

export interface SiteIssue { ok: boolean; msg: string; d: number; min: number; p: [number, number]; q: [number, number]; ids: string[] }
export function checkSite(p: Project, site: Site): SiteIssue[] {
  const out: SiteIssue[] = [], hb = houseRect(p), house: Box | null = hb ? { x0: hb.x0, y0: hb.y0, x1: hb.x1, y1: hb.y1 } : null;
  const boxesOf = (t: string): { id: string; b: Box }[] => (t === 'house' ? (house ? [{ id: 'house', b: house }] : []) : site.items.filter((i) => i.type === t).map((i) => ({ id: i.id, b: itemBox(i) })));
  for (const r of RULES) {
    for (const A of boxesOf(r.a)) {
      if (r.b === 'fence') {
        const f = site, d = Math.min(A.b.x0 - f.x0, f.x0 + f.w - A.b.x1, A.b.y0 - f.y0, f.y0 + f.d - A.b.y1);
        const ins = d >= -1e-6; if (!ins || d < r.min) out.push({ ok: false, msg: ins ? L(`${r.mn}: ${d.toFixed(1)} м (≥ ${r.min} м)`, `${r.en}: ${d.toFixed(1)} m (min ${r.min} m)`) : L(`${r.mn}: хашаанаас гарсан`, `${r.en}: outside the plot`), d, min: r.min, p: [A.b.x0, A.b.y0], q: [A.b.x0, A.b.y0], ids: [A.id] });
        continue;
      }
      for (const B of boxesOf(r.b)) {
        const bd = boxDist(A.b, B.b), ok = bd.d >= r.min;
        out.push({ ok, msg: L(`${r.mn}: ${bd.d.toFixed(1)} м (≥ ${r.min} м)`, `${r.en}: ${bd.d.toFixed(1)} m (min ${r.min} m)`), d: bd.d, min: r.min, p: bd.p, q: bd.q, ids: [A.id, B.id] });
      }
    }
  }
  return out.sort((a, b) => Number(a.ok) - Number(b.ok));
}

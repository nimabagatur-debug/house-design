// Yearly heating estimate from the building envelope (indicative, steady-state degree-day method).
// Heat loss H [W/K] = Σ U·A (walls, roof, floor, windows, doors) + ventilation 0.34·n·V.
// Energy [kWh] = H · HDD · 24 / 1000 · (1 − gains share). Fuel = energy / efficiency.
import type { Project } from './types';
import { L } from './i18n';
import { wv, polyArea } from './geometry';
import { defSpec, regionOf, wallR, roofR, floorR, WINDOWS } from './specs';
import { roofRects } from './project';

// Ulaanbaatar monthly mean temperatures, °C (Jan…Dec)
const UB_T = [-21, -16.4, -5.3, 2.8, 11.1, 16.8, 18.5, 16.7, 11.3, 2.2, -9.2, -18.8];
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
// regional shift of monthly means versus Ulaanbaatar (indicative)
const SHIFT: Record<string, number> = { ub: 0, darkhan: -0.5, erdenet: .5, khangai: -1.5, north: -3, west: -1.5, east: 1, gobi: 3 };
export const MONTHS_MN = ['1-р сар', '2-р сар', '3-р сар', '4-р сар', '5-р сар', '6-р сар', '7-р сар', '8-р сар', '9-р сар', '10-р сар', '11-р сар', '12-р сар'];
export const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export type Fuel = 'coal' | 'electric' | 'night' | 'heatpump' | 'district';
export interface HeatPrices { coal: number; elec: number; district: number; tIn: number; ach: number }
/** Sample prices — the user enters their own (₮ per tonne of briquettes, ₮ per kWh, ₮ per m² per month) */
export const defHeat = (): HeatPrices => ({ coal: 300000, elec: 180, district: 1800, tIn: 20, ach: .5 });
export const FUELS: { key: Fuel; mn: string; en: string }[] = [
  { key: 'coal', mn: 'Шахмал түлш / нүүрс (зуух, бойлер)', en: 'Briquettes / coal (stove, boiler)' },
  { key: 'electric', mn: 'Цахилгаан халаагуур', en: 'Electric heaters' },
  { key: 'night', mn: 'Цахилгаан, шөнийн хөнгөлөлттэй (гэр хороолол)', en: 'Electric with night discount (ger district)' },
  { key: 'heatpump', mn: 'Дулааны насос', en: 'Heat pump' },
  { key: 'district', mn: 'Төвийн дулаан (м² тутамд)', en: 'District heating (per m²)' },
];

export interface HeatResult {
  H: number; parts: { name: string; w: number }[]; peakKW: number; hdd: number; kWh: number; monthly: number[];
  area: number;
}

/** Heat loss and yearly energy for given U-values (null = use the project's) */
export function heatLoss(p: Project, over: { wallR?: number; roofR?: number; floorR?: number; winU?: number } = {}, pr = defHeat()): HeatResult {
  const sp = p.spec || defSpec(), rg = regionOf(sp.region), sh = SHIFT[rg.key] ?? 0;
  const Uw = 1 / (over.wallR ?? wallR(p.tech.layers)), Ur = 1 / (over.roofR ?? roofR(sp.roofIns)), Uf = 1 / (over.floorR ?? floorR(sp.floorIns));
  const Uwin = over.winU ?? (WINDOWS.find((w) => w[0] === sp.window)?.[3] ?? 1.6), Udoor = 1.5;
  let Awall = 0, Awin = 0, Adoor = 0, V = 0, A = 0;
  for (const f of p.floors) {
    for (const w of f.walls) {
      if (w.thickness < .2 || w.height < 1.5) continue;
      let a = wv(w).L * w.height;
      for (const o of f.openings) if (o.wallId === w.id) { const oa = o.width * Math.min(o.height, w.height); a -= oa; if (o.type === 'window') Awin += oa; else Adoor += oa; }
      Awall += Math.max(0, a);
    }
    const fa = f.rooms.filter((r) => !/веранда|veranda/i.test(r.name)).reduce((s, r) => s + Math.abs(polyArea(r.points)), 0);
    A += fa; V += fa * Math.max(2.5, ...f.walls.map((w) => w.height), 0);
  }
  const g = p.floors[0], A0 = g ? g.rooms.filter((r) => !/веранда|veranda/i.test(r.name)).reduce((s, r) => s + Math.abs(polyArea(r.points)), 0) : 0;
  const Aroof = roofRects(p).reduce((s, b) => s + b.w * b.h, 0) || A0;
  const parts = [
    { name: L('Гадна хана', 'Walls'), w: Uw * Awall }, { name: L('Дээвэр / тааз', 'Roof / ceiling'), w: Ur * Aroof },
    { name: L('Шал', 'Floor'), w: Uf * A0 * .6 }, { name: L('Цонх', 'Windows'), w: Uwin * Awin }, { name: L('Хаалга', 'Doors'), w: Udoor * Adoor },
    { name: L('Агаар сэлгэлт', 'Ventilation'), w: .34 * pr.ach * V },
  ];
  const H = parts.reduce((s, x) => s + x.w, 0);
  const monthly = UB_T.map((t, i) => { const hdd = Math.max(0, pr.tIn - 2 - (t + sh)) * DAYS[i]; return H * hdd * 24 / 1000 * .85; }); // 2 K of internal gains, 15% solar
  const hdd = UB_T.reduce((s, t, i) => s + Math.max(0, pr.tIn - 2 - (t + sh)) * DAYS[i], 0);
  return { H, parts, peakKW: H * (pr.tIn - rg.tMin) / 1000, hdd, kWh: monthly.reduce((a, b) => a + b, 0), monthly, area: A };
}

/** Yearly cost in ₮ for a fuel */
export function fuelCost(r: HeatResult, fuel: Fuel, pr = defHeat()): { cost: number; amount: string; monthly: number[] } {
  if (fuel === 'coal') {
    // ~5 kWh of heat per kg of briquettes, stove/boiler efficiency ~55 %
    const kg = r.kWh / (5 * .55), m = r.monthly.map((k) => k / (5 * .55) / 1000 * pr.coal);
    return { cost: kg / 1000 * pr.coal, amount: `${(kg / 1000).toFixed(1)} ${L('тонн', 't')} (≈${Math.round(kg / 25)} ${L('шуудай 25 кг', 'bags of 25 kg')})`, monthly: m };
  }
  if (fuel === 'electric' || fuel === 'night') {
    const m = r.monthly.map((k, i) => {
      if (fuel === 'night' && (i >= 10 || i <= 2)) { const night = k * .6, free = Math.min(night, 1500); return (k - free) * pr.elec; } // Nov–Mar: night use up to 1,500 kWh discounted
      return k * pr.elec;
    });
    return { cost: m.reduce((a, b) => a + b, 0), amount: `${Math.round(r.kWh).toLocaleString('en-US')} kWh`, monthly: m };
  }
  if (fuel === 'heatpump') { const cop = 2.3, m = r.monthly.map((k) => k / cop * pr.elec); return { cost: m.reduce((a, b) => a + b, 0), amount: `${Math.round(r.kWh / cop).toLocaleString('en-US')} kWh (COP ${cop})`, monthly: m }; }
  const m = r.monthly.map((k, i) => (i >= 8 || i <= 4 ? r.area * pr.district : 0));
  return { cost: m.reduce((a, b) => a + b, 0), amount: `${r.area.toFixed(0)} m² × 8 ${L('сар', 'months')}`, monthly: m };
}

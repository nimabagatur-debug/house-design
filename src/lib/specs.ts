// Construction specification presets for Mongolian conditions.
// Every number here is an indicative starting value for a concept design: frost depth must come from a
// geotechnical survey of the site, and thermal targets from the current БНбД 23-02-09 (Барилгын дулаан хамгаалалт).
import type { Project, Spec, WallLayer } from './types';
import { L } from './i18n';

export interface Region { key: string; mn: string; en: string; frost: number; tMin: number; permafrost?: boolean }
// frost: indicative seasonal frost depth (m); tMin: typical coldest-week design temperature (°C)
export const REGIONS: Region[] = [
  { key: 'ub', mn: 'Улаанбаатар', en: 'Ulaanbaatar', frost: 2.8, tMin: -39 },
  { key: 'darkhan', mn: 'Дархан, Сэлэнгэ', en: 'Darkhan, Selenge', frost: 3.0, tMin: -40 },
  { key: 'erdenet', mn: 'Эрдэнэт, Орхон', en: 'Erdenet, Orkhon', frost: 3.0, tMin: -38 },
  { key: 'khangai', mn: 'Хангайн бүс (Архангай, Өвөрхангай)', en: 'Khangai (Arkhangai, Uvurkhangai)', frost: 3.2, tMin: -40, permafrost: true },
  { key: 'north', mn: 'Хөвсгөл, Хэнтий (мөнх цэвдэгтэй)', en: 'Khuvsgul, Khentii (permafrost)', frost: 3.5, tMin: -45, permafrost: true },
  { key: 'west', mn: 'Баруун бүс (Ховд, Увс)', en: 'Western (Khovd, Uvs)', frost: 3.0, tMin: -42 },
  { key: 'east', mn: 'Зүүн бүс (Дорнод, Сүхбаатар)', en: 'Eastern (Dornod, Sukhbaatar)', frost: 2.8, tMin: -38 },
  { key: 'gobi', mn: 'Говь (Даланзадгад, Сайншанд, Замын-Үүд)', en: 'Gobi (Dalanzadgad, Sainshand, Zamiin-Uud)', frost: 2.3, tMin: -32 },
];
export const regionOf = (k?: string) => REGIONS.find((r) => r.key === k) || REGIONS[0];

// thermal conductivity λ, W/(m·K), typical design values per material key used in wall layers
export const LAMBDA: Record<string, number> = { plaster: 0.8, brick: 0.7, block: 0.16, conc: 1.9, ins: 0.04, wood: 0.15 };

export interface WallSys { key: string; mn: string; en: string; layers: () => WallLayer[]; price: number }
const ly = (mn: string, en: string, mm: number, mat: string): WallLayer => [L(mn, en), mm, mat];
export const WALL_SYS: WallSys[] = [
  { key: 'brick_eps', mn: 'Тоосго 380 + EPS 150', en: 'Brick 380 + EPS 150', price: 185000,
    layers: () => [ly('Гипсэн шавардлага', 'Gypsum plaster', 20, 'plaster'), ly('Тоосгон өрлөг', 'Brick masonry', 380, 'brick'), ly('EPS дулаалга', 'EPS insulation', 150, 'ins'), ly('Торон дээрх фасадны шавардлага', 'Facade plaster on mesh', 15, 'plaster')] },
  { key: 'block_wool', mn: 'Хөнгөн блок 300 + чулуун хөвөн 100', en: 'Aerated block 300 + mineral wool 100', price: 165000,
    layers: () => [ly('Гипсэн шавардлага', 'Gypsum plaster', 15, 'plaster'), ly('Хөнгөн бетон блок D500', 'Aerated concrete block D500', 300, 'block'), ly('Чулуун хөвөн', 'Mineral wool', 100, 'ins'), ly('Фасадны шавардлага', 'Facade plaster', 15, 'plaster')] },
  { key: 'timber', mn: 'Модон каркас 200 + хөвөн', en: 'Timber frame 200 + wool', price: 140000,
    layers: () => [ly('Гипсэн хавтан', 'Gypsum board', 13, 'plaster'), ly('Уурын хаалт + рейк', 'Vapour barrier + battens', 25, 'wood'), ly('Каркас хооронд чулуун хөвөн', 'Mineral wool between studs', 200, 'ins'), ly('OSB хавтан', 'OSB sheathing', 12, 'wood'), ly('Гаднах дулаалга', 'External insulation', 50, 'ins'), ly('Модон бүрээс', 'Timber cladding', 20, 'wood')] },
  { key: 'sip', mn: 'SIP хавтан 224', en: 'SIP panel 224', price: 150000,
    layers: () => [ly('Гипсэн хавтан', 'Gypsum board', 13, 'plaster'), ly('OSB', 'OSB', 12, 'wood'), ly('EPS цөм', 'EPS core', 200, 'ins'), ly('OSB', 'OSB', 12, 'wood'), ly('Фасадны бүрээс', 'Facade finish', 20, 'plaster')] },
  { key: 'concrete', mn: 'Цутгамал бетон 200 + EPS 150', en: 'Cast concrete 200 + EPS 150', price: 210000,
    layers: () => [ly('Шавардлага', 'Plaster', 15, 'plaster'), ly('Төмөр бетон хана', 'Reinforced concrete wall', 200, 'conc'), ly('EPS дулаалга', 'EPS insulation', 150, 'ins'), ly('Фасадны шавардлага', 'Facade plaster', 15, 'plaster')] },
];
export const wallSysOf = (k?: string) => WALL_SYS.find((w) => w.key === k) || WALL_SYS[0];

export const HEATING: [string, string, string][] = [
  ['central', 'Төвийн дулаан', 'District heating'], ['electric', 'Цахилгаан халаагуур / дулаан шал', 'Electric heaters / underfloor'],
  ['boiler', 'Бие даасан бойлер (цахилгаан)', 'Own boiler (electric)'], ['heatpump', 'Дулааны насос', 'Heat pump'],
];
export const WINDOWS: [string, string, string, number][] = [ // key, mn, en, U-value W/m²K
  ['pvc3', 'PVC, 3 давхар шил', 'PVC, triple glazing', 1.0], ['pvc2', 'PVC, 2 давхар шил', 'PVC, double glazing', 1.6], ['wood3', 'Модон, 3 давхар шил', 'Timber, triple glazing', 0.9],
];

/** Indicative targets used for the checks — confirm against the current БНбД 23-02-09 */
export const TARGET = { wallR: 3.2, roofR: 4.5, floorR: 3.0, windowU: 1.6 };

export const defSpec = (): Spec => ({ region: 'ub', wallSys: 'brick_eps', roofIns: 250, floorIns: 100, heating: 'central', window: 'pvc3' });

const RSI = 0.13, RSE = 0.04;
/** Thermal resistance of a wall build-up, m²K/W (surface resistances included) */
export function wallR(layers: WallLayer[]) { return RSI + RSE + layers.reduce((a, l) => a + (+l[1] / 1000) / (LAMBDA[l[2]] || 0.5), 0); }
export const roofR = (mm: number) => 0.14 + mm / 1000 / 0.04 + 0.2;  // insulation + boards and air layers
export const floorR = (mm: number) => 0.17 + mm / 1000 / 0.035 + 0.15 / 1.9 + 0.3;

export function applyRegion(p: Project, key: string) {
  const r = regionOf(key); p.spec = { ...(p.spec || defSpec()), region: r.key };
  p.tech.frost = r.frost;
  if (p.tech.depth < r.frost + 0.2) p.tech.depth = Math.round((r.frost + 0.2) * 10) / 10;
}
export function applyWallSys(p: Project, key: string) {
  const w = wallSysOf(key); p.spec = { ...(p.spec || defSpec()), wallSys: w.key };
  p.tech.layers = w.layers();
  p.costs.wallExt = w.price;
  const tot = p.tech.layers.reduce((a, l) => a + +l[1], 0) / 1000;
  // keep exterior walls in the plan as thick as the chosen build-up
  for (const f of p.floors) for (const wl of f.walls) if (wl.thickness >= 0.2) wl.thickness = Math.round(tot * 100) / 100;
}

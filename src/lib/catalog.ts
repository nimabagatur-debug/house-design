import { getLang } from './i18n';

export interface Proto { type: string; mn: string; en: string; cat: string; w: number; d: number; h: number; color: string; price: number }

const C: [string, string, string, string, number, number, number, string, number][] = [
  ['sofa', 'Буйдан', 'Sofa', 'living', 2.1, .9, .85, '#6f8f99', 2500000],
  ['armchair', 'Түшлэгтэй сандал', 'Armchair', 'living', .85, .85, .85, '#c98b5e', 900000],
  ['coffee_table', 'Кофены ширээ', 'Coffee table', 'living', 1.1, .6, .42, '#8a6446', 350000],
  ['tv_unit', 'ТВ тавиур', 'TV unit', 'living', 1.6, .42, .5, '#3d3d3d', 600000],
  ['bookshelf', 'Номын тавиур', 'Bookshelf', 'living', .9, .32, 1.9, '#a47b55', 450000],
  ['bed_double', 'Давхар ор', 'Double bed', 'bedroom', 1.6, 2.05, .5, '#a9b8c4', 1800000],
  ['bed_single', 'Ганц ор', 'Single bed', 'bedroom', .9, 2.0, .5, '#c7b49a', 900000],
  ['nightstand', 'Орны шүүгээ', 'Nightstand', 'bedroom', .45, .4, .55, '#a47b55', 200000],
  ['wardrobe', 'Хувцасны шүүгээ', 'Wardrobe', 'bedroom', 1.2, .6, 2.1, '#b08a62', 1200000],
  ['dresser', 'Шургуулгатай шүүгээ', 'Dresser', 'bedroom', 1.0, .45, .8, '#a47b55', 600000],
  ['counter', 'Гал тогооны тавцан', 'Kitchen counter', 'kitchen', 1.2, .6, .9, '#eae6df', 1200000],
  ['kitchen_sink', 'Угаалтуур', 'Kitchen sink', 'kitchen', .8, .6, .9, '#eae6df', 800000],
  ['stove', 'Плита', 'Stove', 'kitchen', .6, .6, .9, '#d9dbdc', 1500000],
  ['fridge', 'Хөргөгч', 'Fridge', 'kitchen', .7, .7, 1.85, '#eef0f2', 2200000],
  ['dining_table', 'Хоолны ширээ', 'Dining table', 'kitchen', 1.6, .9, .75, '#9b6f4a', 900000],
  ['round_table', 'Дугуй ширээ', 'Round table', 'kitchen', 1.0, 1.0, .75, '#9b6f4a', 600000],
  ['chair', 'Сандал', 'Chair', 'kitchen', .45, .5, .9, '#5c4a3a', 150000],
  ['toilet', 'Суултуур', 'Toilet', 'bathroom', .4, .65, .75, '#ffffff', 450000],
  ['bathtub', 'Ванн', 'Bathtub', 'bathroom', .75, 1.7, .55, '#ffffff', 1200000],
  ['shower', 'Шүршүүр', 'Shower', 'bathroom', .9, .9, 2.0, '#f4f6f7', 1500000],
  ['basin', 'Гар угаагуур', 'Washbasin', 'bathroom', .6, .45, .85, '#ffffff', 400000],
  ['washer', 'Угаалгын машин', 'Washing machine', 'bathroom', .6, .6, .85, '#f2f2f2', 1600000],
  ['desk', 'Бичгийн ширээ', 'Desk', 'office', 1.2, .6, .75, '#b8916b', 500000],
  ['office_chair', 'Ажлын сандал', 'Office chair', 'office', .6, .6, 1.0, '#34393b', 400000],
  ['rug', 'Хивс', 'Rug', 'decor', 2.0, 1.4, .01, '#c9a27a', 300000],
  ['plant', 'Ургамал', 'Plant', 'decor', .45, .45, 1.2, '#5d8a4e', 80000],
  ['lamp', 'Шалны гэрэл', 'Floor lamp', 'decor', .4, .4, 1.6, '#efe2bd', 150000],
  ['stairs', 'Шат (шулуун)', 'Stairs (straight)', 'structure', 1.0, 4.76, 3.0, '#b8916b', 3500000],
  ['stairs_l', 'Г хэлбэрийн шат', 'L-shaped stairs', 'structure', 3.52, 3.24, 3.0, '#b8916b', 4500000],
];
export const CATALOG: Proto[] = C.map(([type, mn, en, cat, w, d, h, color, price]) => ({ type, mn, en, cat, w, d, h, color, price }));
export const PROTO: Record<string, Proto> = Object.fromEntries(CATALOG.map((p) => [p.type, p]));
export const protoName = (type: string) => { const p = PROTO[type]; return p ? (getLang() === 'mn' ? p.mn : p.en) : type; };

export const CATS: [string, string, string][] = [
  ['all', 'Бүгд', 'All'], ['living', 'Зочны', 'Living'], ['bedroom', 'Унтлага', 'Bedroom'], ['kitchen', 'Гал тогоо', 'Kitchen'],
  ['bathroom', 'Угаалга', 'Bathroom'], ['office', 'Ажлын', 'Office'], ['decor', 'Чимэглэл', 'Decor'], ['structure', 'Барилга', 'Structure'],
];

// floor finishes: key, mn, en, colour, sample price ₮/m²
export const FLOORS: [string, string, string, string, number][] = [
  ['Oak', 'Царс мод', 'Oak', '#d8b98c', 65000], ['Walnut', 'Хушга мод', 'Walnut', '#94704f', 85000],
  ['Light tile', 'Цайвар хавтан', 'Light tile', '#e6e4de', 45000], ['Grey tile', 'Саарал хавтан', 'Grey tile', '#c2c6c7', 40000],
  ['Marble', 'Гантиг', 'Marble', '#f2efea', 120000], ['Carpet', 'Хивсэнцэр', 'Carpet', '#bdb5aa', 35000],
  ['Concrete', 'Бетон', 'Concrete', '#aeaba6', 30000], ['Sage', 'Ногоовтор', 'Sage', '#cfdccf', 50000],
];
export const floorFinishName = (c: string) => FLOORS.find((f) => f[3].toLowerCase() === String(c).toLowerCase());
export const ROOMCOL = ['#e3cfae', '#d6c2a2', '#dcdcd6', '#cfdde3', '#e4dccf', '#e6d3c8', '#d5dfcf'];

export function shade(hex: string, f: number): string {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const tt = f < 0 ? 0 : 255, k = Math.abs(f);
  r = Math.round(r + (tt - r) * k); g = Math.round(g + (tt - g) * k); b = Math.round(b + (tt - b) * k);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

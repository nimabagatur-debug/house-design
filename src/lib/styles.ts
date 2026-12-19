// Style templates: one click sets roof, facade, wall colours, floor finishes per room type and furniture tones.
import type { Project, RoofType } from './types';
import { L } from './i18n';

export type Facade = 'plaster' | 'brick' | 'wood' | 'stone' | 'metal';
export type RoomKind = 'living' | 'bed' | 'kitchen' | 'bath' | 'hall' | 'garage' | 'veranda' | 'office' | 'other';

export interface Style {
  key: string; mn: string; en: string; dmn: string; den: string;
  roof: { type: RoofType; pitch: number; color: string; overhang: number };
  facade: Facade; ext: string; trim: string; int: string;
  floors: Partial<Record<RoomKind, string>>; // finish colours (FLOORS colours where possible)
  wood: string; fabric: string; accent: string;
  swatch: string[];
}

export const STYLES: Style[] = [
  { key: 'modern', mn: 'Орчин үеийн', en: 'Modern', dmn: 'Хавтгай дээвэр, цагаан фасад, том цонх', den: 'Flat roof, white facade, large glazing',
    roof: { type: 'flat', pitch: 0, color: '#3b4148', overhang: 0 }, facade: 'plaster', ext: '#f2f2ef', trim: '#2b2f33', int: '#f6f6f3',
    floors: { living: '#d8b98c', bed: '#d8b98c', kitchen: '#c2c6c7', bath: '#c2c6c7', hall: '#c2c6c7', garage: '#aeaba6', veranda: '#94704f' }, wood: '#b08a62', fabric: '#7d8a92', accent: '#2f6fed', swatch: ['#f2f2ef', '#2b2f33', '#d8b98c'] },
  { key: 'scandi', mn: 'Скандинав', en: 'Scandinavian', dmn: 'Хоёр налуу, цайвар мод, цагаан дотор', den: 'Gable roof, light timber, white interiors',
    roof: { type: 'gable', pitch: 40, color: '#2e3338', overhang: .4 }, facade: 'wood', ext: '#e9e4da', trim: '#ffffff', int: '#fbfaf7',
    floors: { living: '#d8b98c', bed: '#d8b98c', kitchen: '#e6e4de', bath: '#f2efea', hall: '#d8b98c', garage: '#aeaba6', veranda: '#d8b98c' }, wood: '#d9bf98', fabric: '#c9ccc8', accent: '#6f8f99', swatch: ['#e9e4da', '#2e3338', '#d9bf98'] },
  { key: 'classic', mn: 'Сонгодог', en: 'Classic', dmn: 'Дөрвөн налуу, улаан дээвэр, дулаан өнгө', den: 'Hip roof, red tiles, warm tones',
    roof: { type: 'hip', pitch: 30, color: '#8c3b2e', overhang: .5 }, facade: 'plaster', ext: '#efe3cc', trim: '#ffffff', int: '#f4ecdf',
    floors: { living: '#94704f', bed: '#94704f', kitchen: '#f2efea', bath: '#f2efea', hall: '#f2efea', garage: '#aeaba6', veranda: '#c2c6c7' }, wood: '#7a5134', fabric: '#8c5a4a', accent: '#a0413a', swatch: ['#efe3cc', '#8c3b2e', '#94704f'] },
  { key: 'steppe', mn: 'Талын орчин үе', en: 'Steppe contemporary', dmn: 'Бага налуу, цагаан ба хөх, монгол хээтэй өнгө', den: 'Low pitch, white and blue, Mongolian-inspired colours',
    roof: { type: 'gable', pitch: 20, color: '#2a5d9f', overhang: .6 }, facade: 'plaster', ext: '#fbfbf8', trim: '#c4472d', int: '#fbf7ef',
    floors: { living: '#d8b98c', bed: '#d8b98c', kitchen: '#e6e4de', bath: '#cfdde3', hall: '#e6e4de', garage: '#aeaba6', veranda: '#94704f' }, wood: '#c4472d', fabric: '#2a5d9f', accent: '#e8a33d', swatch: ['#fbfbf8', '#2a5d9f', '#c4472d'] },
  { key: 'chalet', mn: 'Уулын байшин', en: 'Mountain chalet', dmn: 'Эгц дээвэр, мод, чулуун цоколь', den: 'Steep roof, timber, stone base',
    roof: { type: 'gable', pitch: 45, color: '#3d2f28', overhang: .8 }, facade: 'wood', ext: '#8a5f3e', trim: '#f2ead8', int: '#efe3cc',
    floors: { living: '#94704f', bed: '#94704f', kitchen: '#aeaba6', bath: '#c2c6c7', hall: '#94704f', garage: '#aeaba6', veranda: '#94704f' }, wood: '#7a5134', fabric: '#a65d3f', accent: '#5d8a4e', swatch: ['#8a5f3e', '#3d2f28', '#f2ead8'] },
  { key: 'loft', mn: 'Лофт', en: 'Industrial loft', dmn: 'Тоосгон фасад, хар төмөр, бетон шал', den: 'Brick facade, black steel, concrete floors',
    roof: { type: 'flat', pitch: 0, color: '#26292c', overhang: 0 }, facade: 'brick', ext: '#9b4a35', trim: '#1f2224', int: '#e9e6e1',
    floors: { living: '#aeaba6', bed: '#94704f', kitchen: '#aeaba6', bath: '#c2c6c7', hall: '#aeaba6', garage: '#aeaba6', veranda: '#aeaba6' }, wood: '#5c4636', fabric: '#4d5256', accent: '#d27a2c', swatch: ['#9b4a35', '#1f2224', '#aeaba6'] },
  { key: 'japandi', mn: 'Жапанди', en: 'Japandi', dmn: 'Намхан налуу, цайвар мод, байгалийн өнгө', den: 'Low roof, pale wood, natural tones',
    roof: { type: 'hip', pitch: 22, color: '#3f4440', overhang: .9 }, facade: 'wood', ext: '#d9cbb3', trim: '#3f4440', int: '#f3efe6',
    floors: { living: '#d8b98c', bed: '#bdb5aa', kitchen: '#d8b98c', bath: '#cfdccf', hall: '#d8b98c', garage: '#aeaba6', veranda: '#d8b98c' }, wood: '#cdb48f', fabric: '#b9b2a2', accent: '#5f6f52', swatch: ['#d9cbb3', '#3f4440', '#cfdccf'] },
  { key: 'farmhouse', mn: 'Хөдөөгийн', en: 'Farmhouse', dmn: 'Хоёр налуу, цагаан банз, том веранда', den: 'Gable roof, white boards, big porch',
    roof: { type: 'gable', pitch: 35, color: '#4b4f52', overhang: .5 }, facade: 'wood', ext: '#f7f5ef', trim: '#2f3337', int: '#faf7f0',
    floors: { living: '#94704f', bed: '#d8b98c', kitchen: '#94704f', bath: '#f2efea', hall: '#94704f', garage: '#aeaba6', veranda: '#94704f' }, wood: '#8a6446', fabric: '#9aa58f', accent: '#6f8f99', swatch: ['#f7f5ef', '#4b4f52', '#94704f'] },
  { key: 'stone', mn: 'Чулуун', en: 'Stone villa', dmn: 'Чулуун фасад, дөрвөн налуу, хүрэн дээвэр', den: 'Stone facade, hip roof, brown tiles',
    roof: { type: 'hip', pitch: 28, color: '#5a4031', overhang: .5 }, facade: 'stone', ext: '#c9bfae', trim: '#f4efe6', int: '#f3eee5',
    floors: { living: '#f2efea', bed: '#94704f', kitchen: '#f2efea', bath: '#f2efea', hall: '#f2efea', garage: '#aeaba6', veranda: '#c2c6c7' }, wood: '#6e4b33', fabric: '#b49a7a', accent: '#8a6446', swatch: ['#c9bfae', '#5a4031', '#f2efea'] },
];
export const styleOf = (k?: string) => STYLES.find((s) => s.key === k);
export const styleName = (s: Style) => L(s.mn, s.en);

const KW: [RoomKind, RegExp][] = [
  ['living', /зочн|living|lounge|танхим/i], ['bed', /унтл|bed|хүүхд|child|master/i], ['kitchen', /гал тогоо|kitchen|хоолн|dining/i],
  ['bath', /угаал|ариун|бие засах|bath|wc|toilet|shower|душ/i], ['hall', /хонгил|коридор|орох|hall|corridor|entry|lobby|шат|stair/i],
  ['garage', /гараж|garage/i], ['veranda', /веранда|террас|тагт|veranda|terrace|porch|balcony/i], ['office', /ажлын|office|study/i],
];
export function roomKind(name: string): RoomKind { for (const [k, r] of KW) if (r.test(name)) return k; return 'other'; }

const furnWood = new Set(['coffee_table', 'bookshelf', 'nightstand', 'wardrobe', 'dresser', 'dining_table', 'round_table', 'desk']);
const furnFabric = new Set(['sofa', 'armchair', 'bed_double', 'bed_single', 'rug']);

/** Applies a style to the whole project (one undo step when called inside mutate) */
export function applyStyle(p: Project, key: string) {
  const s = styleOf(key); if (!s) return;
  p.style = s.key;
  p.roof = { ...p.roof, type: s.roof.type, pitch: s.roof.pitch || p.roof.pitch, color: s.roof.color, overhang: s.roof.overhang };
  for (const f of p.floors) {
    for (const w of f.walls) w.color = w.thickness >= 0.2 ? s.ext : s.int;
    for (const r of f.rooms) { const c = s.floors[roomKind(r.name)]; if (c) r.floor = c; }
    for (const it of f.items) { if (furnWood.has(it.type)) it.color = s.wood; else if (furnFabric.has(it.type)) it.color = it.type === 'rug' ? s.accent : s.fabric; }
  }
}

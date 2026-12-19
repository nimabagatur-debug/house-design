// Step-by-step build plan: stages with cost, rough duration, and a calendar that keeps wet work
// (earthworks, concrete, masonry, roofing) inside the outdoor building season.
import type { Project } from './types';
import { L } from './i18n';
import { takeoff } from './materials';
import { calcCost } from './cost';
import { projectArea } from './project';

export interface Stage { key: string; name: string; cost: number; weeks: number; outdoor: boolean; note: string }
const SEASON = [3, 4, 5, 6, 7, 8, 9]; // April … October (0-based months) for outdoor wet work

export function buildStages(p: Project, crews = 1): Stage[] {
  const M = takeoff(p), R = calcCost(p), lab = 1 + (+p.costs.labour || 0) / 100, q = (k: string) => M.lines.find((l) => l.key === k)?.qty || 0;
  const sum = (keys: string[]) => M.lines.filter((l) => keys.includes(l.key)).reduce((a, l) => a + l.total, 0) * lab;
  const grp = (g: string) => R.L.filter((l) => l.grp === g).reduce((a, l) => a + l.total, 0);
  const area = projectArea(p), apt = p.meta?.kind === 'apartment', c = Math.max(1, crews), fl = p.floors.length;
  const fin = R.L.filter((l) => /өнгөлгөө|finish/i.test(l.grp)).reduce((a, l) => a + l.total, 0) * lab;
  const furn = R.L.filter((l) => /тавилга|furniture/i.test(l.grp)).reduce((a, l) => a + l.total, 0);
  const matAll = M.total * lab, mep = matAll * .15;
  const st: Stage[] = apt ? [] : [
    { key: 'prep', name: L('Бэлтгэл, газар шороо', 'Site prep and digging'), cost: sum(['excav', 'gravel']) + 2_000_000, weeks: Math.max(1, Math.ceil(q('excav') / 60)), outdoor: true, note: L('Газар хэмжилт, геотехникийн судалгаа, зөвшөөрөл, шуудуу ухах', 'Survey, soil test, permit, trenches') },
    { key: 'found', name: L('Суурь', 'Foundation'), cost: sum(['concFound', 'xps', 'bitumen']) + q('rebar') * .5 * (p.costs.mat?.rebar ?? 3600) * lab, weeks: Math.ceil(q('concFound') / (15 * c)) + 2, outdoor: true, note: L('Арматур, хэвлэлт, бетон цутгалт, 2+ долоо хоног бэхжүүлэлт', 'Rebar, formwork, pour, 2+ weeks curing') },
    { key: 'walls', name: L('Хана, өрлөг', 'Walls'), cost: sum(['brick', 'block', 'mortar', 'concWall', 'timber', 'insWall']), weeks: Math.ceil(((q('brick') / 400) + (q('block') / 28) + q('concWall') + q('timber') * 4) / (2.5 * 5 * c)) + fl, outdoor: true, note: L(`${fl} давхар, хүйтэнд өрлөг хийхгүй`, `${fl} storey(s); no masonry in frost`) },
    ...(fl > 1 ? [{ key: 'slab', name: L('Давхар хоорондын хучилт, шат', 'Floor slabs and stairs'), cost: sum(['concSlab']) * .5, weeks: 2 * (fl - 1), outdoor: true, note: L('Цутгамал хавтан эсвэл бэлэн хавтан', 'Cast or precast slabs') }] : []),
    { key: 'roof', name: L('Дээвэр', 'Roof'), cost: sum(['roofSheet', 'membrane', 'insRoof', 'rafters', 'gutter']) + (fl > 1 ? 0 : sum(['concSlab']) * .2), weeks: Math.max(2, Math.ceil(q('roofSheet') / (40 * c))), outdoor: true, note: L('Хийц, мембран, бүрээс — хаалттай болгох', 'Frame, membrane, covering — weather-tight') },
  ];
  st.push(
    { key: 'open', name: L('Цонх, гадна хаалга', 'Windows and outer doors'), cost: sum(['window', 'doorExt']), weeks: 1, outdoor: !apt, note: L('Барилгыг дулаан хаах', 'Close up the building') },
    { key: 'mep', name: L('Цахилгаан, ус, халаалт', 'Electrics, water, heating'), cost: mep, weeks: Math.max(2, Math.ceil(area / (60 * c))), outdoor: false, note: L('Ойролцоогоор материалын 15% — тусад нь зураг төсөл хийлгэнэ', 'About 15% of materials — needs its own design') },
    { key: 'finish', name: L('Дотор засал: шавардлага, шал, будаг', 'Interior: plaster, floors, paint'), cost: sum(['plaster', 'paint', 'doorInt']) + fin, weeks: Math.max(2, Math.ceil(area / (25 * c))), outdoor: false, note: L('Халаалт ажиллаж эхэлсний дараа өвөл хийж болно', 'Can run in winter once heating works') },
    { key: 'furn', name: L('Тавилга, нүүх', 'Furniture and moving in'), cost: furn, weeks: 1, outdoor: false, note: L('Тавилгыг дараа нь аажмаар авч болно', 'Furniture can come later') },
  );
  return st.filter((s) => s.cost > 0 || s.weeks > 0).map((s) => ({ ...s, weeks: Math.max(1, s.weeks) }));
}

export interface Slot { stage: Stage; start: number; end: number } // in weeks from the start date
/** Places stages one after another; outdoor stages wait for the building season (April–October). */
export function schedule(stages: Stage[], startMonth: number): { slots: Slot[]; weeks: number } {
  const monthOf = (w: number) => Math.floor((startMonth + w / 4.345) % 12 + 12) % 12;
  let t = 0; const slots: Slot[] = [];
  for (const s of stages) {
    if (s.outdoor) {
      let guard = 0; // wait for spring, and make sure the stage can finish before winter or split across seasons
      while (!SEASON.includes(monthOf(t)) && guard++ < 60) t += 1;
      let left = s.weeks, start = t;
      while (left > 0 && guard++ < 400) { if (SEASON.includes(monthOf(t))) left--; t += 1; }
      slots.push({ stage: s, start, end: t });
    } else { slots.push({ stage: s, start: t, end: t + s.weeks }); t += s.weeks; }
  }
  return { slots, weeks: t };
}

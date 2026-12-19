// Display units. The model is always metres; only what people read and type changes.
export type Units = 'metric' | 'imperial';
let units: Units = 'metric';
export const setUnits = (u: Units | undefined) => { units = u === 'imperial' ? 'imperial' : 'metric'; };
export const getUnits = () => units;
const IN = 0.0254, FT2 = 10.7639;

/** A length for labels: "4.50 m" / "85 cm" or 14′ 9″ */
export function fmtLen(m: number): string {
  if (units === 'imperial') { const tin = Math.round(m / IN); const ft = Math.floor(tin / 12), inch = tin - ft * 12; return ft ? `${ft}′ ${inch}″` : `${inch}″`; }
  return m >= 1 ? m.toFixed(2) + ' m' : Math.round(m * 100) + ' cm';
}
export const fmtArea = (m2: number, d = 1) => (units === 'imperial' ? Math.round(m2 * FT2) + ' ft²' : m2.toFixed(d) + ' m²');
export const areaUnit = () => (units === 'imperial' ? 'ft²' : 'm²');
export const toArea = (m2: number) => (units === 'imperial' ? m2 * FT2 : m2);
/** Input fields: centimetres or inches */
export const uLen = () => (units === 'imperial' ? 'in' : 'cm');
export const toU = (m: number) => (units === 'imperial' ? Math.round(m / IN * 10) / 10 : Math.round(m * 100));
export const fromU = (v: number) => (units === 'imperial' ? v * IN : v / 100);

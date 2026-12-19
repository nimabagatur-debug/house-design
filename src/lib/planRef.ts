import type { PlanEngine } from './plan2d';
/** The engine of the mounted 2D plan, for toolbar actions (zoom, fit, export, keys) */
export const planRef: { current: PlanEngine | null } = { current: null };

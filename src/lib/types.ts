// Shared geometric data model used by the 2D editor, the 3D view, cost and drawings.
// All lengths are in metres, angles in degrees. Plan coordinates: x to the right, y down.

export type Pt = [number, number];

export interface Wall {
  id: string;
  x1: number; y1: number; x2: number; y2: number;
  thickness: number;
  height: number;
  color: string;
}

export interface Room {
  id: string;
  name: string;
  floor: string; // floor finish colour
  points: Pt[];
}

export type OpeningType = 'door' | 'window';
export interface Opening {
  id: string;
  wallId: string;
  type: OpeningType;
  t: number;      // centre position along the wall, 0..1
  width: number;
  height: number;
  sill: number;
  flip: number;   // bit 1 = hinge side, bit 2 = swing side
}

export interface Item {
  id: string;
  type: string;
  x: number; y: number;
  rot: number;
  w: number; d: number; h: number;
  color: string;
  elev: number;
}

export interface Floor {
  id: string;
  name: string;
  height: number;
  walls: Wall[];
  rooms: Room[];
  openings: Opening[];
  items: Item[];
}

export type RoofType = 'gable' | 'hip' | 'flat';
export interface Roof { type: RoofType; pitch: number; overhang: number; color: string; show: boolean }

export type WallLayer = [string, number, string]; // name, mm, material
export interface Tech {
  depth: number; frost: number; plinth: number; footW: number; footH: number; fwall: number;
  basement: boolean; baseH: number; slab: number;
  layers: WallLayer[];
  roofLayers: string[]; flatLayers: string[];
  rafter: string; rafSp: number; sheetW: number;
  secAt?: number | null; // section 1–1 position 0..1 along the building (null = through the stairs)
}

export interface Costs {
  wallExt: number; wallInt: number; foundation: number; slab: number; roof: number;
  door: number; window: number;
  floors: Record<string, number>;
  otherFloor: number;
  furn: Record<string, number>;
  labour: number; contingency: number;
  currency?: 'MNT' | 'USD';
  rate?: number;               // ₮ per 1 USD
  mat?: Record<string, number>; // material unit prices, ₮
}

export interface Project {
  id: string;
  name: string;
  defaults: { wallT: number; wallH: number };
  opts: { grid: boolean; snap: boolean; dims: boolean; tags: boolean; units?: 'metric' | 'imperial'; mep?: { elec?: boolean; heat?: boolean; vent?: boolean } };
  floors: Floor[];
  cur: number;
  roof: Roof;
  costs: Costs;
  tech: Tech;
  spec?: Spec;
  heat?: { fuel: string; coal: number; elec: number; district: number; tIn: number; ach: number };
  site?: Site;
  build?: { start: number; crews: number; years: number };
  /** Roof pieces for houses made of several blocks (wings); absent = one roof over the top floor */
  roofBlocks?: { x0: number; y0: number; x1: number; y1: number; level: number }[];
  style?: string;
  meta?: { kind?: 'house' | 'apartment'; partner?: string; template?: string };
  updatedAt?: string;
}

export type SelKind = 'item' | 'wall' | 'opening' | 'room';
export interface Sel { kind: SelKind; id: string }
export type Tool = 'select' | 'wall' | 'room' | 'door' | 'window' | 'pan';
export type View = 'plan' | 'site' | '3d' | 'cost' | 'draw' | 'spec';
export type Lang = 'mn' | 'en';

/** Construction specification for Mongolian conditions (indicative values, editable) */
export interface Spec {
  region: string;     // REGIONS key
  wallSys: string;    // WALL_SYS key
  roofIns: number;    // roof / attic insulation, mm of mineral wool
  floorIns: number;   // ground floor slab insulation, mm XPS
  heating: string;    // HEATING key
  window: string;     // WINDOWS key
}

/** Land plot (хашаа) around the house, in the same coordinates as the floor plans */
export interface SiteItem { id: string; type: string; x: number; y: number; w: number; d: number; rot: number }
export interface Site { x0: number; y0: number; w: number; d: number; items: SiteItem[] }

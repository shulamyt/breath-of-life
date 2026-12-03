import { create } from 'zustand';
import { fitAffine } from '../domain/affine';
import { computeGeo } from '../domain/geo';
import { dominantRotation, parseDxf } from '../domain/dxf';
import { buildPlan, buildingOn, nextColor, upsertBuilding } from '../domain/plan';
import type { DemData } from '../domain/terrain';
import { readInsUnits, UNIT_TO_M } from '../domain/units';
import type {
  Affine,
  Building,
  BgSource,
  GeoCalib,
  GeoPoint,
  OsmBuilding,
  PlanPoly,
  RawPoly,
  Vec2,
  View2D,
} from '../domain/types';

export type DrawableImage = HTMLImageElement | HTMLCanvasElement;

/** צילום מסך שנטען (או מוזאיקה). */
export interface ImageSource {
  readonly el: DrawableImage;
  readonly w: number;
  readonly h: number;
  /** הקובץ המקורי (רק לצילומי מסך; מוזאיקה לא נשמרת). */
  readonly blob: Blob | null;
}

/** שכבת הרקע בתוכנית: הצילום ממופה לתוכנית לפי מיפוי אפיני. */
export interface BgLayer {
  readonly img: DrawableImage;
  readonly A: Affine;
  readonly opacity: number;
  readonly src: BgSource;
}

export interface CalibState {
  readonly imgPts: readonly Vec2[];
  readonly planPts: readonly Vec2[];
  readonly awaitPlan: boolean;
}

export interface CopySource {
  readonly floors: number;
  readonly h: number;
  readonly base: number;
  readonly color: string;
}

/** נתוני טופוגרפיה ותצ"א שנטענו לסשן. לא נשמרים בפרויקט. */
export interface TerrainLayer {
  readonly dem: DemData;
  readonly A: Affine;
  readonly aW: number;
  readonly aH: number;
  readonly aerialCanvas: HTMLCanvasElement;
  readonly h0: number;
}

export interface AppState {
  dxfName: string;
  dxfText: string | null;
  raw: readonly RawPoly[];
  plan: readonly PlanPoly[];
  scale: number;
  rot: number;
  buildings: readonly Building[];
  sel: number;
  hover: number;
  copySrc: CopySource | null;
  view: View2D | null;
  fitTick: number;

  image: ImageSource | null;
  bg: BgLayer | null;
  calib: CalibState | null;

  geo: GeoCalib | null;
  geoMode: 'plan' | 'map' | null;
  geoPts: readonly GeoPoint[];
  geoPending: Vec2 | null;

  terrain: TerrainLayer | null;
  terrainOn: boolean;
  osm: readonly OsmBuilding[];
  osmFloors: number;

  edges: boolean;
  sunDate: string;
  sunHour: number;
  shadows: boolean;

  imageDialogOpen: boolean;
  mapDialogOpen: boolean;

  status: string;
  saveState: string;
  restoring: boolean;

  loadDxf: (text: string, name: string) => void;
  restoreDxf: (text: string, scale: number, rot: number) => void;
  setScale: (v: number) => void;
  setRot: (v: number) => void;
  select: (i: number) => void;
  setHover: (i: number) => void;
  setView: (v: View2D) => void;
  requestFit: () => void;
  setCopy: (on: boolean) => void;
  copyBuildingTo: (i: number) => void;
  addBuilding: (floors: number, h: number, base: number) => void;
  removeBuilding: (i: number) => void;
  setEdges: (on: boolean) => void;
  setSunDate: (d: string) => void;
  setSunHour: (h: number) => void;
  setShadows: (on: boolean) => void;
  setOsmFloors: (n: number) => void;
  setImage: (img: ImageSource | null) => void;
  setOpacity: (v: number) => void;
  setBg: (bg: BgLayer | null) => void;
  startCalib: () => void;
  calibAddImagePoint: (u: number, v: number) => void;
  calibAddPlanPoint: (x: number, y: number) => void;
  calibUndo: () => void;
  calibApply: () => string | null;
  cancelCalib: () => void;
  startGeo: () => void;
  geoPlanPick: (x: number, y: number) => void;
  geoMapPick: (lat: number, lon: number) => void;
  geoCancelPending: () => void;
  finishGeo: () => string | null;
  cancelGeo: () => void;
  setGeoFromPts: (pts: readonly GeoPoint[]) => void;
  setTerrain: (t: TerrainLayer | null) => void;
  setTerrainOn: (on: boolean) => void;
  setOsm: (list: readonly OsmBuilding[]) => void;
  setImageDialog: (open: boolean) => void;
  setMapDialog: (open: boolean) => void;
  setStatus: (s: string) => void;
  setSaveState: (s: string) => void;
  setRestoring: (on: boolean) => void;
  resetProject: () => void;
}

const initial = {
  dxfName: '',
  dxfText: null,
  raw: [] as RawPoly[],
  plan: [] as PlanPoly[],
  scale: 1,
  rot: 0,
  buildings: [] as Building[],
  sel: -1,
  hover: -1,
  copySrc: null,
  view: null,
  fitTick: 0,
  image: null,
  bg: null,
  calib: null,
  geo: null,
  geoMode: null,
  geoPts: [] as GeoPoint[],
  geoPending: null,
  terrain: null,
  terrainOn: true,
  osm: [] as OsmBuilding[],
  osmFloors: 3,
  edges: true,
  sunDate: '',
  sunHour: 12,
  shadows: true,
  imageDialogOpen: false,
  mapDialogOpen: false,
  status: 'טרם נטען קובץ. שמרו את קובץ ה-AutoCAD כ-DXF (DWG לא נתמך בדפדפן).',
  saveState: '',
  restoring: false,
};

const STALE_GEO = ' העוגן הגיאוגרפי תלוי בתוכנית ויש לקבוע אותו מחדש.';

export const useStore = create<AppState>()((set, get) => ({
  ...initial,

  loadDxf: (text, name) => {
    const raw = parseDxf(text);
    const units = readInsUnits(text);
    const scale = UNIT_TO_M[units] ?? get().scale;
    const rot = dominantRotation(raw);
    const closed = raw.filter((p) => p.closed).length;
    set({
      dxfText: text,
      dxfName: name,
      raw,
      scale,
      rot,
      plan: buildPlan(raw, scale, rot),
      buildings: [],
      sel: -1,
      hover: -1,
      copySrc: null,
      calib: null,
      fitTick: get().fitTick + 1,
      status: `${name}: ${raw.length} אובייקטים, ${closed} חלקות סגורות · מכפיל יחידות ${scale}`,
    });
  },

  restoreDxf: (text, scale, rot) => {
    const raw = parseDxf(text);
    set({
      dxfText: text,
      raw,
      scale,
      rot,
      plan: buildPlan(raw, scale, rot),
      buildings: [],
      sel: -1,
      hover: -1,
      copySrc: null,
      fitTick: get().fitTick + 1,
    });
  },

  setScale: (v) => {
    const s = get();
    set({
      scale: v,
      plan: buildPlan(s.raw, v, s.rot),
      fitTick: s.fitTick + 1,
      status: s.geo ? STALE_GEO.trim() : s.status,
    });
  },

  setRot: (v) => {
    const s = get();
    set({
      rot: v,
      plan: buildPlan(s.raw, s.scale, v),
      fitTick: s.fitTick + 1,
      status: s.geo ? STALE_GEO.trim() : s.status,
    });
  },

  select: (i) => {
    set({ sel: i });
  },

  setHover: (i) => {
    if (get().hover !== i) set({ hover: i });
  },

  setView: (v) => {
    set({ view: v });
  },

  requestFit: () => {
    set({ fitTick: get().fitTick + 1 });
  },

  setCopy: (on) => {
    const s = get();
    const src = on ? buildingOn(s.buildings, s.sel) : undefined;
    set({
      copySrc: src ? { floors: src.floors, h: src.h, base: src.base, color: src.color } : null,
    });
  },

  copyBuildingTo: (i) => {
    const s = get();
    const src = s.copySrc;
    if (!src) return;
    set({
      buildings: upsertBuilding(s.buildings, { poly: i, floors: src.floors, h: src.h, base: src.base, color: src.color }),
      sel: i,
    });
  },

  addBuilding: (floors, h, base) => {
    const s = get();
    if (s.sel < 0) return;
    const existing = buildingOn(s.buildings, s.sel);
    const color = existing ? existing.color : nextColor(s.buildings.length);
    set({ buildings: upsertBuilding(s.buildings, { poly: s.sel, floors, h, base, color }) });
  },

  removeBuilding: (i) => {
    set({ buildings: get().buildings.filter((b) => b.poly !== i) });
  },

  setEdges: (on) => {
    set({ edges: on });
  },

  setSunDate: (d) => {
    set({ sunDate: d });
  },

  setSunHour: (h) => {
    set({ sunHour: h });
  },

  setShadows: (on) => {
    set({ shadows: on });
  },

  setOsmFloors: (n) => {
    set({ osmFloors: n });
  },

  setImage: (img) => {
    set({ image: img, bg: null, calib: null });
  },

  setOpacity: (v) => {
    const bg = get().bg;
    set({ bg: bg ? { ...bg, opacity: v } : null });
  },

  setBg: (bg) => {
    set({ bg });
  },

  startCalib: () => {
    if (!get().image) return;
    set({ calib: { imgPts: [], planPts: [], awaitPlan: false }, copySrc: null });
  },

  calibAddImagePoint: (u, v) => {
    const c = get().calib;
    if (!c || c.awaitPlan) return;
    set({ calib: { ...c, imgPts: [...c.imgPts, { x: u, y: v }], awaitPlan: true } });
  },

  calibAddPlanPoint: (x, y) => {
    const c = get().calib;
    if (!c || !c.awaitPlan) return;
    set({ calib: { ...c, planPts: [...c.planPts, { x, y }], awaitPlan: false } });
  },

  calibUndo: () => {
    const c = get().calib;
    if (!c) return;
    if (c.awaitPlan) {
      set({ calib: { ...c, imgPts: c.imgPts.slice(0, -1), awaitPlan: false } });
    } else {
      set({ calib: { ...c, imgPts: c.imgPts.slice(0, -1), planPts: c.planPts.slice(0, -1) } });
    }
  },

  calibApply: () => {
    const s = get();
    const c = s.calib;
    const img = s.image;
    if (!c || !img) return 'אין כיול פעיל';
    const n = Math.min(c.imgPts.length, c.planPts.length);
    if (n < 3) return 'נדרשות לפחות 3 נקודות תואמות';
    const A = fitAffine(c.imgPts.slice(0, n), c.planPts.slice(0, n));
    if (!A) return 'הנקודות לא מספיקות לכיול. נסו נקודות שאינן על קו ישר אחד.';
    let se = 0;
    for (let k = 0; k < n; k++) {
      const p = c.imgPts[k]!;
      const q = c.planPts[k]!;
      const X = A.a * p.x + A.b * p.y + A.c;
      const Y = A.d * p.x + A.e * p.y + A.f;
      se += (X - q.x) ** 2 + (Y - q.y) ** 2;
    }
    const rms = Math.sqrt(se / n);
    set({
      bg: { img: img.el, A, opacity: s.bg?.opacity ?? 0.6, src: 'shot' },
      calib: null,
      status: `הכיול הוחל. סטייה ממוצעת: ${rms.toFixed(2)} מ'`,
    });
    return null;
  },

  cancelCalib: () => {
    set({ calib: null });
  },

  startGeo: () => {
    set({ copySrc: null, geoMode: 'plan', geoPts: [], geoPending: null });
  },

  geoPlanPick: (x, y) => {
    if (get().geoMode !== 'plan') return;
    set({ geoPending: { x, y }, geoMode: 'map', mapDialogOpen: true });
  },

  geoMapPick: (lat, lon) => {
    const s = get();
    if (s.geoMode !== 'map' || !s.geoPending) return;
    const pt: GeoPoint = { ax: s.geoPending.x, ay: s.geoPending.y, lat, lon };
    set({
      geoPts: [...s.geoPts, pt],
      geoMode: 'plan',
      geoPending: null,
      mapDialogOpen: false,
    });
  },

  geoCancelPending: () => {
    if (get().geoMode === 'map') set({ geoMode: 'plan', geoPending: null, mapDialogOpen: false });
  },

  finishGeo: () => {
    const s = get();
    try {
      const geo = computeGeo(s.geoPts);
      set({
        geo,
        geoMode: null,
        geoPts: [],
        geoPending: null,
        status: `העוגן נקבע (${geo.pts.length} נקודות), סטייה ממוצעת ${geo.rms.toFixed(2)} מ'`,
      });
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : 'שגיאה בכיול העוגן';
    }
  },

  cancelGeo: () => {
    set({ geoMode: null, geoPts: [], geoPending: null, mapDialogOpen: false });
  },

  setGeoFromPts: (pts) => {
    try {
      set({ geo: computeGeo(pts) });
    } catch {
      set({ geo: null });
    }
  },

  setTerrain: (t) => {
    set({ terrain: t });
  },

  setTerrainOn: (on) => {
    set({ terrainOn: on });
  },

  setOsm: (list) => {
    set({ osm: list });
  },

  setImageDialog: (open) => {
    set({ imageDialogOpen: open });
  },

  setMapDialog: (open) => {
    set({ mapDialogOpen: open });
  },

  setStatus: (s) => {
    set({ status: s });
  },

  setSaveState: (s) => {
    set({ saveState: s });
  },

  setRestoring: (on) => {
    set({ restoring: on });
  },

  resetProject: () => {
    set({
      ...initial,
      status: initial.status,
      fitTick: get().fitTick + 1,
      view: null,
    });
  },
}));

/** נקודות 2D של כל החלקות הסגורות, לצורך התאמת מבט. */
export function allPlanBounds(plan: readonly PlanPoly[]): { x0: number; y0: number; x1: number; y1: number } | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of plan) {
    for (const q of p.pts) {
      x0 = Math.min(x0, q.x);
      y0 = Math.min(y0, q.y);
      x1 = Math.max(x1, q.x);
      y1 = Math.max(y1, q.y);
    }
  }
  return Number.isFinite(x0) ? { x0, y0, x1, y1 } : null;
}

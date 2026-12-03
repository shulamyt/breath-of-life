import { applyAffine, fitAffine, invertAffine } from './affine';
import type { Affine, GeoBBox, GeoCalib, GeoPoint, LatLon, Rect, Vec2 } from './types';

export const R_EARTH = 6378137;
export const TILE = 256;

/** מרקטור: מטרים על הכדור. */
export function merc(lat: number, lon: number): { X: number; Y: number } {
  return {
    X: (R_EARTH * lon * Math.PI) / 180,
    Y: R_EARTH * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)),
  };
}

export function unmerc(X: number, Y: number): LatLon {
  return {
    lat: ((2 * Math.atan(Math.exp(Y / R_EARTH)) - Math.PI / 2) * 180) / Math.PI,
    lon: ((X / R_EARTH) * 180) / Math.PI,
  };
}

/**
 * מחשב עוגן מנקודות (לפחות 3). מקבע מרחב מקומי (מזרח, צפון) סביב הנקודה הראשונה.
 * לא מניח כיוון צפון: הסיבוב, קנה המידה וההזזה נגזרים מהנקודות.
 * @throws Error אם יש פחות מ-3 נקודות, או אם הנקודות על קו ישר.
 */
export function computeGeo(pts: readonly GeoPoint[]): GeoCalib {
  if (pts.length < 3) throw new Error('נדרשות לפחות 3 נקודות');
  const first = pts[0]!;
  const lat0 = first.lat;
  const lon0 = first.lon;
  const k = Math.cos((lat0 * Math.PI) / 180);
  const m0 = merc(lat0, lon0);
  const from: Vec2[] = pts.map((p) => ({ x: p.ax, y: p.ay }));
  const to: Vec2[] = pts.map((p) => {
    const m = merc(p.lat, p.lon);
    return { x: (m.X - m0.X) * k, y: (m.Y - m0.Y) * k };
  });
  const M = fitAffine(from, to);
  if (!M) throw new Error('הנקודות לא מספיקות לכיול');
  const inv = invertAffine(M);
  if (!inv) throw new Error('הנקודות על קו ישר');
  let se = 0;
  from.forEach((p, i) => {
    const e = applyAffine(M, p.x, p.y);
    se += (e.x - to[i]!.x) ** 2 + (e.y - to[i]!.y) ** 2;
  });
  return { lat0, lon0, M, inv, pts, rms: Math.sqrt(se / pts.length) };
}

/** תוכנית (מטרים) -> קואורדינטות גיאוגרפיות. */
export function planToGeo(g: GeoCalib, x: number, y: number): LatLon {
  const k = Math.cos((g.lat0 * Math.PI) / 180);
  const m0 = merc(g.lat0, g.lon0);
  const en = applyAffine(g.M, x, y);
  return unmerc(m0.X + en.x / k, m0.Y + en.y / k);
}

/** קואורדינטות גיאוגרפיות -> תוכנית (מטרים). */
export function geoToPlan(g: GeoCalib, lat: number, lon: number): Vec2 {
  const k = Math.cos((g.lat0 * Math.PI) / 180);
  const m0 = merc(g.lat0, g.lon0);
  const m = merc(lat, lon);
  return applyAffine(g.inv, (m.X - m0.X) * k, (m.Y - m0.Y) * k);
}

/** תיבה גיאוגרפית שמכסה מלבן בתוכנית. */
export function geoBoxOfRect(g: GeoCalib, r: Rect): GeoBBox {
  let lat0 = 90;
  let lat1 = -90;
  let lon0 = 180;
  let lon1 = -180;
  for (const [x, y] of [
    [r.x0, r.y0],
    [r.x1, r.y0],
    [r.x0, r.y1],
    [r.x1, r.y1],
  ] as const) {
    const p = planToGeo(g, x, y);
    lat0 = Math.min(lat0, p.lat);
    lat1 = Math.max(lat1, p.lat);
    lon0 = Math.min(lon0, p.lon);
    lon1 = Math.max(lon1, p.lon);
  }
  return { lat0, lat1, lon0, lon1 };
}

/** מיקום אופקי בפיקסלי אריחים (Web Mercator). */
export function lon2px(lon: number, z: number): number {
  return ((lon + 180) / 360) * TILE * 2 ** z;
}

export function lat2px(lat: number, z: number): number {
  const rad = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * TILE * 2 ** z;
}

export interface TileRange {
  readonly tx0: number;
  readonly tx1: number;
  readonly ty0: number;
  readonly ty1: number;
}

export function tileRange(bb: GeoBBox, z: number): TileRange {
  return {
    tx0: Math.floor(lon2px(bb.lon0, z) / TILE),
    tx1: Math.floor(lon2px(bb.lon1, z) / TILE),
    ty0: Math.floor(lat2px(bb.lat1, z) / TILE),
    ty1: Math.floor(lat2px(bb.lat0, z) / TILE),
  };
}

/** הרמה הגבוהה ביותר בטווח שבה האזור נכנס ל-16x16 אריחים לכל היותר. */
export function pickZoom(bb: GeoBBox, zMax: number, zMin: number): number {
  for (let z = zMax; z >= zMin; z--) {
    const r = tileRange(bb, z);
    if (r.tx1 - r.tx0 + 1 <= 16 && r.ty1 - r.ty0 + 1 <= 16) return z;
  }
  throw new Error('האזור גדול מדי. בחרו אזור קטן יותר.');
}

export interface MosaicMeta {
  readonly z: number;
  readonly px0: number;
  readonly py0: number;
}

/**
 * מיפוי פיקסל של מוזאיקת אריחים -> תוכנית. המיפוי אפיני (מרקטור מקומי),
 * לכן מחשבים שלוש נקודות ושואבים מהן את המטריצה.
 */
export function mosaicAffine(g: GeoCalib, m: MosaicMeta): Affine {
  const world = TILE * 2 ** m.z;
  const C = 2 * Math.PI * R_EARTH;
  const k = Math.cos((g.lat0 * Math.PI) / 180);
  const m0 = merc(g.lat0, g.lon0);
  const toPlan = (u: number, v: number): Vec2 => {
    const X = ((m.px0 + u) / world - 0.5) * C;
    const Y = (0.5 - (m.py0 + v) / world) * C;
    return applyAffine(g.inv, (X - m0.X) * k, (Y - m0.Y) * k);
  };
  const P0 = toPlan(0, 0);
  const Pu = toPlan(1, 0);
  const Pv = toPlan(0, 1);
  return {
    a: Pu.x - P0.x,
    b: Pv.x - P0.x,
    c: P0.x,
    d: Pu.y - P0.y,
    e: Pv.y - P0.y,
    f: P0.y,
  };
}

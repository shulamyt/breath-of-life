import { geoToPlan, geoBoxOfRect } from './geo';
import type { GeoBBox, GeoCalib, OsmBuilding, Rect, Vec2 } from './types';

/** קומה בגובה ברירת מחדל (מטרים), כמו במבנים של המשתמשת. */
export const FLOOR_HEIGHT = 3.2;

export interface OsmElement {
  readonly geometry?: readonly { readonly lat: number; readonly lon: number }[];
  readonly tags?: Readonly<Record<string, string>>;
}

/** שאילתת Overpass למבנים בתיבה גיאוגרפית (תוצאה בפורמט JSON עם geometry). */
export function osmBuildingsQuery(bb: GeoBBox): string {
  return `[out:json][timeout:90];way["building"](${bb.lat0},${bb.lon0},${bb.lat1},${bb.lon1});out geom;`;
}

/** גובה המבנה: תיוג height, אחרת building:levels, אחרת מספר הקומות ברירת המחדל. */
export function osmHeight(tags: Readonly<Record<string, string>>, defaultFloors: number): number {
  const h = parseFloat((tags['height'] ?? '').replace(',', '.'));
  if (h > 0) return h;
  const levels = parseFloat(tags['building:levels'] ?? '');
  if (levels > 0) return levels * FLOOR_HEIGHT;
  return defaultFloors * FLOOR_HEIGHT;
}

/**
 * ממיר תשובת Overpass למבנים בתוכנית. מבנים בלי גאומטריה תקינה מדולגים.
 * baseAt מחזיר את גובה הבסיס (לפי טופוגרפיה) בנקודה בתוכנית.
 */
export function osmToBuildings(
  elements: readonly OsmElement[],
  g: GeoCalib,
  defaultFloors: number,
  baseAt: (x: number, y: number) => number,
): OsmBuilding[] {
  const out: OsmBuilding[] = [];
  for (const e of elements) {
    if (!e.geometry || e.geometry.length < 4) continue;
    let pts: Vec2[] = e.geometry.map((p) => geoToPlan(g, p.lat, p.lon));
    const first = pts[0]!;
    const last = pts[pts.length - 1]!;
    if (Math.hypot(first.x - last.x, first.y - last.y) < 1e-6) pts = pts.slice(0, -1);
    if (pts.length < 3) continue;
    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    out.push({ pts, h: osmHeight(e.tags ?? {}, defaultFloors), base: baseAt(cx, cy) });
  }
  return out;
}

/** תיבה גיאוגרפית שמכסה את המלבן בתוכנית, עם מרווח (מטרים). */
export function osmBBoxForRect(g: GeoCalib, r: Rect, padMeters: number): GeoBBox {
  return geoBoxOfRect(g, {
    x0: r.x0 - padMeters,
    y0: r.y0 - padMeters,
    x1: r.x1 + padMeters,
    y1: r.y1 + padMeters,
  });
}

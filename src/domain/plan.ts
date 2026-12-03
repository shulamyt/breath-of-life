import { polygonArea } from './polygon';
import type { Building, PlanPoly, RawPoly, Vec2, View2D } from './types';

/** פלטת הצבעים למבנים חדשים (לפי הסדר). */
export const BUILDING_COLORS = ['#60a5fa', '#34d399', '#f59e0b', '#f472b6', '#a78bfa', '#2dd4bf', '#fb923c', '#facc15'] as const;

/** תוכנית במטרים: מכפיל היחידות ואז סיבוב סביב הראשית. */
export function buildPlan(raw: readonly RawPoly[], scale: number, rot: number): PlanPoly[] {
  const rad = (rot * Math.PI) / 180;
  const cs = Math.cos(rad);
  const sn = Math.sin(rad);
  return raw.map((p) => {
    const pts: Vec2[] = p.pts.map((q) => {
      const x = q.x * scale;
      const y = q.y * scale;
      return { x: x * cs - y * sn, y: x * sn + y * cs };
    });
    return { pts, closed: p.closed, area: p.closed ? polygonArea(pts) : 0 };
  });
}

/** המבנה שמוגדר על חלקה נתונה, אם קיים. */
export function buildingOn(buildings: readonly Building[], poly: number): Building | undefined {
  return buildings.find((b) => b.poly === poly);
}

/** מוסיף מבנה או מחליף מבנה קיים על אותה חלקה. */
export function upsertBuilding(buildings: readonly Building[], rec: Building): Building[] {
  const idx = buildings.findIndex((b) => b.poly === rec.poly);
  if (idx < 0) return [...buildings, rec];
  return buildings.map((b, i) => (i === idx ? rec : b));
}

/** צבע למבנה חדש לפי מספר המבנים הקיימים. */
export function nextColor(count: number): string {
  return BUILDING_COLORS[count % BUILDING_COLORS.length] ?? '#60a5fa';
}

/** המרה בין קואורדינטות מסך (פיקסלים) לתוכנית (מטרים). */
export function worldToScreen(v: View2D, x: number, y: number): Vec2 {
  return { x: v.ox + x * v.k, y: v.oy - y * v.k };
}

export function screenToWorld(v: View2D, sx: number, sy: number): Vec2 {
  return { x: (sx - v.ox) / v.k, y: (v.oy - sy) / v.k };
}

/** התאמת תצוגה למלבן נתון בתוך מסך בגודל W x H. */
export function fitView(x0: number, y0: number, x1: number, y1: number, W: number, H: number, pad = 40): View2D {
  const bw = Math.max(x1 - x0, 1e-6);
  const bh = Math.max(y1 - y0, 1e-6);
  const k = Math.min((W - pad * 2) / bw, (H - pad * 2) / bh);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return { k, ox: W / 2 - cx * k, oy: H / 2 + cy * k };
}

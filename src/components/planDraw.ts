import type { Building, OsmBuilding, PlanPoly, View2D } from '../domain/types';
import type { BgLayer } from '../state/store';
import { buildingOn, worldToScreen, screenToWorld } from '../domain/plan';
import { centroid, pointInPolygon } from '../domain/polygon';
import type { CalibState } from '../state/store';

/** כל מה שצריך כדי לצייר את התוכנית הדו-מימדית. */
export interface PlanDrawState {
  readonly plan: readonly PlanPoly[];
  readonly buildings: readonly Building[];
  readonly osm: readonly OsmBuilding[];
  readonly sel: number;
  readonly hover: number;
  readonly bg: BgLayer | null;
  readonly calib: CalibState | null;
  readonly view: View2D;
}

function dimsOf(el: CanvasImageSource & { naturalWidth?: number; naturalHeight?: number; width: number; height: number }): { w: number; h: number } {
  return { w: el.naturalWidth ?? el.width, h: el.naturalHeight ?? el.height };
}

function tracePath(g: CanvasRenderingContext2D, pts: readonly { x: number; y: number }[], v: View2D, closed: boolean): void {
  g.beginPath();
  pts.forEach((q, k) => {
    const p = worldToScreen(v, q.x, q.y);
    if (k === 0) g.moveTo(p.x, p.y);
    else g.lineTo(p.x, p.y);
  });
  if (closed) g.closePath();
}

/** מציירת את הרקע (צילום או מוזאיקה), המבנים, החלקות, והסימונים. */
export function drawPlan(canvas: HTMLCanvasElement, s: PlanDrawState): void {
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const g = canvas.getContext('2d');
  if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, H);
  const v = s.view;

  if (s.bg) {
    const { A } = s.bg;
    const { w, h } = dimsOf(s.bg.img);
    g.save();
    g.globalAlpha = s.bg.opacity;
    // מיפוי פיקסל -> מסך: sx = ox + k·(a·u + b·v + c), sy = oy − k·(d·u + e·v + f)
    g.transform(v.k * A.a, -v.k * A.d, v.k * A.b, -v.k * A.e, v.ox + v.k * A.c, v.oy - v.k * A.f);
    g.drawImage(s.bg.img, 0, 0, w, h);
    g.restore();
  }

  for (const o of s.osm) {
    tracePath(g, o.pts, v, true);
    g.fillStyle = 'rgba(201,183,156,0.45)';
    g.fill();
    g.strokeStyle = '#8b7355';
    g.lineWidth = 0.8;
    g.stroke();
  }

  s.plan.forEach((p, i) => {
    const b = buildingOn(s.buildings, i);
    tracePath(g, p.pts, v, p.closed);
    if (p.closed && (b || i === s.sel)) {
      g.globalAlpha = i === s.sel ? 0.25 : 0.35;
      g.fillStyle = i === s.sel ? '#2563eb' : (b?.color ?? '#2563eb');
      g.fill();
      g.globalAlpha = 1;
    }
    g.strokeStyle = i === s.sel ? '#2563eb' : i === s.hover ? '#f59e0b' : '#334155';
    g.lineWidth = i === s.sel || i === s.hover ? 2.5 : 1;
    g.stroke();
  });

  g.font = '13px system-ui, Arial';
  g.textAlign = 'center';
  for (const b of s.buildings) {
    const p = s.plan[b.poly];
    if (!p) continue;
    const c = worldToScreen(v, centroid(p.pts).x, centroid(p.pts).y);
    const label = `${b.floors} קומות`;
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(255,255,255,.9)';
    g.strokeText(label, c.x, c.y);
    g.fillStyle = '#0f172a';
    g.fillText(label, c.x, c.y);
  }

  if (s.calib) {
    g.font = 'bold 11px system-ui, Arial';
    s.calib.planPts.forEach((p, k) => {
      const c = worldToScreen(v, p.x, p.y);
      g.fillStyle = '#ef4444';
      g.beginPath();
      g.arc(c.x, c.y, 6, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff';
      g.fillText(String(k + 1), c.x, c.y + 4);
    });
  }
}

/** האינדקס של החלקה שמתחת לנקודת המסך (הקטנה ביותר, או הגדולה ביותר אם largest). */
export function hitTest(plan: readonly PlanPoly[], v: View2D, sx: number, sy: number, largest: boolean): number {
  const w = screenToWorld(v, sx, sy);
  let best = -1;
  let ba = largest ? -Infinity : Infinity;
  plan.forEach((p, i) => {
    if (!p.closed || !pointInPolygon(w, p.pts)) return;
    if (largest ? p.area > ba : p.area < ba) {
      best = i;
      ba = p.area;
    }
  });
  return best;
}

/** ציור תמונה ממוזערת עם נקודות הכיול. */
export function drawThumbnail(canvas: HTMLCanvasElement, el: CanvasImageSource & { width: number; height: number }, w: number, h: number, pts: readonly { x: number; y: number }[]): void {
  const W = canvas.clientWidth || 260;
  const H = Math.round((W * h) / w);
  canvas.width = W;
  canvas.height = H;
  canvas.style.height = `${H}px`;
  const g = canvas.getContext('2d');
  if (!g) return;
  g.drawImage(el, 0, 0, W, H);
  g.font = 'bold 11px system-ui, Arial';
  g.textAlign = 'center';
  pts.forEach((p, k) => {
    const x = (p.x / w) * W;
    const y = (p.y / h) * H;
    g.fillStyle = '#ef4444';
    g.beginPath();
    g.arc(x, y, 7, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.fillText(String(k + 1), x, y + 4);
  });
}

/** ציור התמונה המוגדלת בחלון הבחירה. */
export function drawBigImage(
  canvas: HTMLCanvasElement,
  el: CanvasImageSource & { width: number; height: number },
  w: number,
  h: number,
  vz: { k: number; ox: number; oy: number },
  pts: readonly { x: number; y: number }[],
): void {
  const g = canvas.getContext('2d');
  if (!g) return;
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.drawImage(el, vz.ox, vz.oy, w * vz.k, h * vz.k);
  g.font = 'bold 13px system-ui, Arial';
  g.textAlign = 'center';
  pts.forEach((p, k) => {
    const x = vz.ox + p.x * vz.k;
    const y = vz.oy + p.y * vz.k;
    g.fillStyle = '#ef4444';
    g.beginPath();
    g.arc(x, y, 8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.fillText(String(k + 1), x, y + 5);
  });
}

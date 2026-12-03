import DxfParser from 'dxf-parser';
import type { RawPoly, Vec2 } from './types';

interface DxfVertex {
  readonly x: number;
  readonly y: number;
}

interface DxfEntity {
  readonly type: string;
  readonly vertices?: readonly DxfVertex[];
  readonly shape?: boolean;
  readonly center?: DxfVertex;
  readonly radius?: number;
  readonly startAngle?: number;
  readonly endAngle?: number;
  readonly name?: string;
  readonly position?: DxfVertex;
  readonly xScale?: number;
  readonly yScale?: number;
  readonly rotation?: number;
}

interface DxfDoc {
  readonly entities: readonly DxfEntity[];
  readonly blocks?: Readonly<Record<string, { readonly entities?: readonly DxfEntity[] }>>;
}

type Transform = (x: number, y: number) => Vec2;

const MAX_INSERT_DEPTH = 6;

function isDxfDoc(v: unknown): v is DxfDoc {
  return typeof v === 'object' && v !== null && Array.isArray((v as { entities?: unknown }).entities);
}

/**
 * קורא DXF ומחזיר את כל הקווים והחלקות, כולל בלוקים (INSERT), קשתות ועיגולים.
 * @throws Error אם הקובץ לא מכיל ישויות.
 */
export function parseDxf(text: string): RawPoly[] {
  const parsed: unknown = new DxfParser().parseSync(text);
  if (!isDxfDoc(parsed)) throw new Error('לא נמצאו ישויות בקובץ');
  const doc: DxfDoc = parsed;
  const polys: RawPoly[] = [];
  const identity: Transform = (x, y) => ({ x, y });

  const walk = (ents: readonly DxfEntity[], T: Transform, depth: number): void => {
    for (const e of ents) {
      switch (e.type) {
        case 'LWPOLYLINE':
        case 'POLYLINE': {
          let pts = (e.vertices ?? []).map((v) => T(v.x, v.y));
          if (pts.length < 2) break;
          let closed = e.shape === true;
          if (pts.length > 2) {
            const a = pts[0]!;
            const b = pts[pts.length - 1]!;
            if (Math.hypot(a.x - b.x, a.y - b.y) < 1e-6) {
              closed = true;
              pts = pts.slice(0, -1);
            }
          }
          if (closed && pts.length < 3) closed = false;
          polys.push({ pts, closed });
          break;
        }
        case 'LINE': {
          const v = e.vertices;
          if (v && v.length >= 2) {
            polys.push({ pts: [T(v[0]!.x, v[0]!.y), T(v[1]!.x, v[1]!.y)], closed: false });
          }
          break;
        }
        case 'CIRCLE': {
          if (!e.center || e.radius === undefined) break;
          const n = 32;
          const pts: Vec2[] = [];
          for (let k = 0; k < n; k++) {
            const a = (2 * Math.PI * k) / n;
            pts.push(T(e.center.x + e.radius * Math.cos(a), e.center.y + e.radius * Math.sin(a)));
          }
          polys.push({ pts, closed: true });
          break;
        }
        case 'ARC': {
          if (!e.center || e.radius === undefined) break;
          const a0 = e.startAngle ?? 0;
          let a1 = e.endAngle ?? 0;
          if (a1 < a0) a1 += 2 * Math.PI;
          const n = Math.max(4, Math.ceil(((a1 - a0) / (2 * Math.PI)) * 48));
          const pts: Vec2[] = [];
          for (let k = 0; k <= n; k++) {
            const a = a0 + ((a1 - a0) * k) / n;
            pts.push(T(e.center.x + e.radius * Math.cos(a), e.center.y + e.radius * Math.sin(a)));
          }
          polys.push({ pts, closed: false });
          break;
        }
        case 'INSERT': {
          const blk = e.name !== undefined ? doc.blocks?.[e.name] : undefined;
          if (!blk?.entities || depth > MAX_INSERT_DEPTH || !e.position) break;
          const sx = e.xScale ?? 1;
          const sy = e.yScale ?? 1;
          const rot = ((e.rotation ?? 0) * Math.PI) / 180;
          const cs = Math.cos(rot);
          const sn = Math.sin(rot);
          const px = e.position.x;
          const py = e.position.y;
          const inner: Transform = (x, y) => {
            const X = x * sx;
            const Y = y * sy;
            const q = { x: px + X * cs - Y * sn, y: py + X * sn + Y * cs };
            return T(q.x, q.y);
          };
          walk(blk.entities, inner, depth + 1);
          break;
        }
        default:
          break;
      }
    }
  };

  walk(parsed.entities, identity, 0);
  return polys;
}

/**
 * הסיבוב (במעלות) שמיישר את רוב הקווים לצירים. רק לצורך יישור התצוגה לציר השרטוט,
 * לא הנחה על כיוון הצפון.
 */
export function dominantRotation(polys: readonly RawPoly[]): number {
  let S = 0;
  let C = 0;
  for (const p of polys) {
    const n = p.closed ? p.pts.length : p.pts.length - 1;
    for (let i = 0; i < n; i++) {
      const a = p.pts[i]!;
      const b = p.pts[(i + 1) % p.pts.length]!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const L = Math.hypot(dx, dy);
      if (L < 1e-9) continue;
      const t = Math.atan2(dy, dx);
      S += L * Math.sin(4 * t);
      C += L * Math.cos(4 * t);
    }
  }
  if (S === 0 && C === 0) return 0;
  const phi = Math.atan2(S, C) / 4;
  return (-phi * 180) / Math.PI;
}

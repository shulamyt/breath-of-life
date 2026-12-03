import { lat2px, lon2px, planToGeo } from './geo';
import type { GeoCalib } from './types';

/** נתוני גבהים מפוענחים (Terrarium) של מוזאיקה אחת. */
export interface DemData {
  readonly z: number;
  readonly W: number;
  readonly H: number;
  readonly px0: number;
  readonly py0: number;
  /** RGBA של המוזאיקה. */
  readonly data: Uint8ClampedArray;
}

/** פענוח Terrarium: גובה במטרים = R·256 + G + B/256 − 32768. */
export function decodeTerrarium(r: number, g: number, b: number): number {
  return r * 256 + g + b / 256 - 32768;
}

/** גובה בנקודה בתוכנית, בתוך המוזאיקה (אינטרפולציה דו-לינארית). */
export function demHeightAt(dem: DemData, g: GeoCalib, x: number, y: number): number {
  const p = planToGeo(g, x, y);
  const gx = lon2px(p.lon, dem.z) - dem.px0;
  const gy = lat2px(p.lat, dem.z) - dem.py0;
  const cx = Math.min(dem.W - 1.001, Math.max(0, gx));
  const cy = Math.min(dem.H - 1.001, Math.max(0, gy));
  const ix = Math.floor(cx);
  const iy = Math.floor(cy);
  const fx = cx - ix;
  const fy = cy - iy;
  const at = (i: number, j: number): number => {
    const o = (j * dem.W + i) * 4;
    return decodeTerrarium(dem.data[o]!, dem.data[o + 1]!, dem.data[o + 2]!);
  };
  const h00 = at(ix, iy);
  const h10 = at(ix + 1, iy);
  const h01 = at(ix, iy + 1);
  const h11 = at(ix + 1, iy + 1);
  return (h00 * (1 - fx) + h10 * fx) * (1 - fy) + (h01 * (1 - fx) + h11 * fx) * fy;
}

import { describe, expect, it } from 'vitest';
import { applyAffine } from './affine';
import { computeGeo, geoToPlan, lat2px, lon2px, merc, mosaicAffine, planToGeo, pickZoom } from './geo';
import type { GeoPoint } from './types';

const BASE = { lat: 31.73, lon: 34.75 };
const kk = Math.cos((BASE.lat * Math.PI) / 180);
const m0 = merc(BASE.lat, BASE.lon);

/** נקודה במרחב מקומי (מזרח, צפון) במטרים -> קואורדינטות גיאוגרפיות. */
function llFromEN(E: number, N: number): { lat: number; lon: number } {
  const X = m0.X + E / kk;
  const Y = m0.Y + N / kk;
  return { lat: ((2 * Math.atan(Math.exp(Y / 6378137)) - Math.PI / 2) * 180) / Math.PI, lon: ((X / 6378137) * 180) / Math.PI };
}

/** תוכנית מסובבת ב-25° עם הזזה: האמת שהכלי לא מכיר. */
function truthToPlan(E: number, N: number): { x: number; y: number } {
  const R = (25 * Math.PI) / 180;
  return { x: Math.cos(R) * E + Math.sin(R) * N + 40, y: -Math.sin(R) * E + Math.cos(R) * N - 15 };
}

const pts: GeoPoint[] = [
  [0, 0],
  [600, 120],
  [150, 700],
].map(([E, N]) => {
  const ll = llFromEN(E!, N!);
  const p = truthToPlan(E!, N!);
  return { ax: p.x, ay: p.y, lat: ll.lat, lon: ll.lon };
});

describe('computeGeo', () => {
  it('reproduces its own anchor points', () => {
    const g = computeGeo(pts);
    for (const p of pts) {
      const q = geoToPlan(g, p.lat, p.lon);
      expect(Math.hypot(q.x - p.ax, q.y - p.ay)).toBeLessThan(1e-6);
    }
    expect(g.rms).toBeLessThan(1e-6);
  });

  it('predicts an unseen point correctly, with no north assumption', () => {
    const g = computeGeo(pts);
    const ll = llFromEN(300, 300);
    const truth = truthToPlan(300, 300);
    const got = geoToPlan(g, ll.lat, ll.lon);
    expect(Math.hypot(truth.x - got.x, truth.y - got.y)).toBeLessThan(1e-5);
  });

  it('round-trips plan -> geo -> plan', () => {
    const g = computeGeo(pts);
    const p = { x: 480, y: -260 };
    const ll = planToGeo(g, p.x, p.y);
    const back = geoToPlan(g, ll.lat, ll.lon);
    expect(Math.hypot(back.x - p.x, back.y - p.y)).toBeLessThan(1e-6);
  });

  it('rejects fewer than 3 points', () => {
    expect(() => computeGeo(pts.slice(0, 2))).toThrow('נדרשות לפחות 3 נקודות');
  });
});

describe('mosaicAffine', () => {
  it('maps a tile pixel to the same plan point as geoToPlan', () => {
    const g = computeGeo(pts);
    const z = 17;
    const px0 = Math.floor(lon2px(34.72, z) / 256) * 256;
    const py0 = Math.floor(lat2px(31.76, z) / 256) * 256;
    const A = mosaicAffine(g, { z, px0, py0 });
    const lat = 31.7312;
    const lon = 34.7523;
    const u = lon2px(lon, z) - px0;
    const v = lat2px(lat, z) - py0;
    const p = applyAffine(A, u, v);
    const expected = geoToPlan(g, lat, lon);
    expect(Math.hypot(p.x - expected.x, p.y - expected.y)).toBeLessThan(1e-4);
  });
});

describe('pickZoom', () => {
  it('picks a zoom that keeps the mosaic within 16x16 tiles', () => {
    const z = pickZoom({ lat0: 31.7, lat1: 31.73, lon0: 34.73, lon1: 34.77 }, 19, 10);
    expect(z).toBeGreaterThanOrEqual(10);
    expect(z).toBeLessThanOrEqual(19);
  });
});

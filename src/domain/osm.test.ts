import { describe, expect, it } from 'vitest';
import { osmHeight, osmToBuildings } from './osm';
import { computeGeo } from './geo';
import { merc } from './geo';

describe('osmHeight', () => {
  it('prefers the height tag', () => {
    expect(osmHeight({ height: '12,5' }, 3)).toBeCloseTo(12.5);
  });

  it('uses building:levels when there is no height', () => {
    expect(osmHeight({ 'building:levels': '4' }, 3)).toBeCloseTo(4 * 3.2);
  });

  it('falls back to the default floor count', () => {
    expect(osmHeight({}, 3)).toBeCloseTo(3 * 3.2);
  });
});

describe('osmToBuildings', () => {
  it('drops the closing point and skips invalid rings', () => {
    const BASE = { lat: 31.73, lon: 34.75 };
    const k = Math.cos((BASE.lat * Math.PI) / 180);
    const m0 = merc(BASE.lat, BASE.lon);
    const ll = (E: number, N: number) => {
      const X = m0.X + E / k;
      const Y = m0.Y + N / k;
      return { lat: ((2 * Math.atan(Math.exp(Y / 6378137)) - Math.PI / 2) * 180) / Math.PI, lon: ((X / 6378137) * 180) / Math.PI };
    };
    const g = computeGeo(
      [
        [0, 0],
        [100, 0],
        [0, 100],
      ].map(([E, N]) => {
        const p = ll(E!, N!);
        return { ax: E!, ay: N!, lat: p.lat, lon: p.lon };
      }),
    );
    const square = [
      ll(0, 0),
      ll(20, 0),
      ll(20, 20),
      ll(0, 20),
      ll(0, 0),
    ].map((p) => ({ ...p }));
    const out = osmToBuildings(
      [{ geometry: square, tags: { 'building:levels': '2' } }, { geometry: square.slice(0, 2) }],
      g,
      3,
      () => 5,
    );
    expect(out.length).toBe(1);
    expect(out[0]!.pts.length).toBe(4);
    expect(out[0]!.h).toBeCloseTo(2 * 3.2);
    expect(out[0]!.base).toBe(5);
  });
});

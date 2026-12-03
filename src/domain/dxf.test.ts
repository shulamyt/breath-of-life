import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dominantRotation, parseDxf } from './dxf';
import { polygonArea } from './polygon';
import { readInsUnits } from './units';

const sample = readFileSync(new URL('../fixtures/sample.dxf', import.meta.url), 'utf8');

describe('parseDxf', () => {
  it('reads closed and open polylines from the sample file', () => {
    const polys = parseDxf(sample);
    expect(polys.length).toBe(4);
    expect(polys.filter((p) => p.closed).length).toBe(3);
  });

  it('computes the plot area of the sample file', () => {
    const plot = parseDxf(sample).find((p) => p.closed)!;
    expect(polygonArea(plot.pts)).toBeCloseTo(120 * 80, 6);
  });

  it('throws on a file without entities', () => {
    expect(() => parseDxf('0\nEOF\n')).toThrow();
  });
});

describe('dominantRotation', () => {
  it('is zero for an axis-aligned drawing', () => {
    expect(dominantRotation(parseDxf(sample))).toBeCloseTo(0, 6);
  });

  it('returns the angle that aligns a rotated square to the axes', () => {
    const R = (30 * Math.PI) / 180;
    const pts = [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ].map(([x, y]) => ({ x: x! * Math.cos(R) - y! * Math.sin(R), y: x! * Math.sin(R) + y! * Math.cos(R) }));
    expect(dominantRotation([{ pts, closed: true }])).toBeCloseTo(-30, 6);
  });
});

describe('readInsUnits', () => {
  it('reads $INSUNITS from the header', () => {
    expect(readInsUnits('$INSUNITS\n 70\n     5\n')).toBe(5);
  });

  it('returns 0 when missing', () => {
    expect(readInsUnits('0\nEOF\n')).toBe(0);
  });
});

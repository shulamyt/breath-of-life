import { describe, expect, it } from 'vitest';
import { boundsOf, centroid, pointInPolygon, polygonArea } from './polygon';

const square = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
  { x: 10, y: 10 },
  { x: 0, y: 10 },
];

describe('polygon helpers', () => {
  it('computes area and centroid', () => {
    expect(polygonArea(square)).toBe(100);
    expect(centroid(square)).toEqual({ x: 5, y: 5 });
  });

  it('detects points inside and outside', () => {
    expect(pointInPolygon({ x: 5, y: 5 }, square)).toBe(true);
    expect(pointInPolygon({ x: 15, y: 5 }, square)).toBe(false);
  });

  it('gives default bounds for an empty set', () => {
    expect(boundsOf([])).toEqual({ x0: 0, y0: 0, x1: 50, y1: 50 });
  });
});

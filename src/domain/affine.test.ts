import { describe, expect, it } from 'vitest';
import { applyAffine, fitAffine, invertAffine } from './affine';
import type { Affine, Vec2 } from './types';

const truth: Affine = { a: 0.5 * Math.cos(0.7), b: -0.5 * Math.sin(0.7), c: 1000, d: 0.5 * Math.sin(0.7), e: 0.5 * Math.cos(0.7), f: -2000 };
const img: Vec2[] = [
  { x: 0, y: 0 },
  { x: 800, y: 0 },
  { x: 0, y: 600 },
  { x: 800, y: 600 },
  { x: 300, y: 250 },
];

describe('fitAffine', () => {
  it('recovers a known transform from 3 points', () => {
    const plan = img.slice(0, 3).map((p) => applyAffine(truth, p.x, p.y));
    const A = fitAffine(img.slice(0, 3), plan);
    expect(A).not.toBeNull();
    expect(A!.a).toBeCloseTo(truth.a, 9);
    expect(A!.b).toBeCloseTo(truth.b, 9);
    expect(A!.c).toBeCloseTo(truth.c, 6);
    expect(A!.f).toBeCloseTo(truth.f, 6);
  });

  it('fits 5 points with near-zero error', () => {
    const plan = img.map((p) => applyAffine(truth, p.x, p.y));
    const A = fitAffine(img, plan)!;
    for (let k = 0; k < img.length; k++) {
      const e = applyAffine(A, img[k]!.x, img[k]!.y);
      expect(Math.hypot(e.x - plan[k]!.x, e.y - plan[k]!.y)).toBeLessThan(1e-6);
    }
  });

  it('rejects fewer than 3 points', () => {
    expect(fitAffine(img.slice(0, 2), img.slice(0, 2))).toBeNull();
  });

  it('rejects collinear points', () => {
    const line: Vec2[] = [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
      { x: 2, y: 2 },
    ];
    expect(fitAffine(line, line)).toBeNull();
  });
});

describe('invertAffine', () => {
  it('inverts so that a round trip returns the input', () => {
    const inv = invertAffine(truth)!;
    const p = applyAffine(truth, 123, -45);
    const back = applyAffine(inv, p.x, p.y);
    expect(back.x).toBeCloseTo(123, 9);
    expect(back.y).toBeCloseTo(-45, 9);
  });

  it('returns null for a singular transform', () => {
    expect(invertAffine({ a: 1, b: 2, c: 0, d: 2, e: 4, f: 0 })).toBeNull();
  });
});

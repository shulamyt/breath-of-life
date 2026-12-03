import { describe, expect, it } from 'vitest';
import { buildPlan, fitView, nextColor, screenToWorld, upsertBuilding, worldToScreen } from './plan';

describe('buildPlan', () => {
  it('scales drawing units to metres and computes area', () => {
    const plan = buildPlan([{ pts: [{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 1000 }, { x: 0, y: 1000 }], closed: true }], 0.01, 0);
    expect(plan[0]!.pts[2]!.x).toBeCloseTo(10, 9);
    expect(plan[0]!.area).toBeCloseTo(100, 6);
  });

  it('rotates around the origin', () => {
    const plan = buildPlan([{ pts: [{ x: 10, y: 0 }], closed: false }], 1, 90);
    expect(plan[0]!.pts[0]!.x).toBeCloseTo(0, 9);
    expect(plan[0]!.pts[0]!.y).toBeCloseTo(10, 9);
  });
});

describe('buildings', () => {
  it('replaces an existing building on the same plot', () => {
    const a = { poly: 1, floors: 2, h: 3, base: 0, color: '#000' };
    const b = { poly: 1, floors: 5, h: 3, base: 0, color: '#000' };
    const out = upsertBuilding([a], b);
    expect(out).toHaveLength(1);
    expect(out[0]!.floors).toBe(5);
  });

  it('cycles colours', () => {
    expect(nextColor(0)).toBe(nextColor(8));
  });
});

describe('view transform', () => {
  it('screen and world are inverses', () => {
    const v = { ox: 100, oy: 300, k: 2 };
    const s = worldToScreen(v, 10, -5);
    const w = screenToWorld(v, s.x, s.y);
    expect(w.x).toBeCloseTo(10, 9);
    expect(w.y).toBeCloseTo(-5, 9);
  });

  it('fitView centres the bounds', () => {
    const v = fitView(0, 0, 100, 50, 500, 500, 0);
    const c = worldToScreen(v, 50, 25);
    expect(c.x).toBeCloseTo(250, 6);
    expect(c.y).toBeCloseTo(250, 6);
  });
});

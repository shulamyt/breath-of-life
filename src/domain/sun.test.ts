import { describe, expect, it } from 'vitest';
import { formatHour, sunPosition } from './sun';

const deg = (r: number): number => (r * 180) / Math.PI;

describe('sunPosition (Kiryat Malachi, Israel local time)', () => {
  it('is high in summer at midday', () => {
    const s = sunPosition('2026-06-21', 12);
    expect(deg(s.alt)).toBeGreaterThan(75);
    expect(deg(s.alt)).toBeLessThan(80);
  });

  it('is low in winter at midday, near the south', () => {
    const s = sunPosition('2026-12-21', 12);
    expect(deg(s.alt)).toBeGreaterThan(32);
    expect(deg(s.alt)).toBeLessThan(37);
    expect(deg(s.az)).toBeGreaterThan(170);
    expect(deg(s.az)).toBeLessThan(200);
  });

  it('is below the horizon at night', () => {
    expect(sunPosition('2026-06-21', 1).alt).toBeLessThan(0);
  });

  it('is independent of the machine time zone (uses Israel time)', () => {
    const a = sunPosition('2026-03-20', 12);
    expect(deg(a.alt)).toBeGreaterThan(55);
    expect(deg(a.alt)).toBeLessThan(60);
  });
});

describe('formatHour', () => {
  it('formats quarter hours', () => {
    expect(formatHour(12)).toBe('12:00');
    expect(formatHour(8.25)).toBe('08:15');
    expect(formatHour(17.75)).toBe('17:45');
  });
});

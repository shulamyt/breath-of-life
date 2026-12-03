import { describe, expect, it } from 'vitest';
import { decodeTerrarium } from './terrain';

describe('decodeTerrarium', () => {
  it('decodes sea level (0 m) as R=128, G=0, B=0', () => {
    expect(decodeTerrarium(128, 0, 0)).toBeCloseTo(0, 6);
  });

  it('decodes 220.5 m', () => {
    // 220.5 + 32768 = 32988.5 -> R = 128, G = 220 (= 32988 - 32768 - 0), B = 0.5*256
    expect(decodeTerrarium(128, 220, 128)).toBeCloseTo(220.5, 6);
  });
});

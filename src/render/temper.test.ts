import { describe, expect, it } from 'vitest';
import { TEMPERS, personalFactor, walkRate } from './temper';

describe('temper', () => {
  it('every profile has a sane range', () => {
    for (const [name, t] of Object.entries(TEMPERS)) {
      expect(t.idleMinS, name).toBeGreaterThan(0);
      expect(t.idleMaxS, name).toBeGreaterThanOrEqual(t.idleMinS);
      expect(t.eatS, name).toBeGreaterThan(0);
      expect(t.speed, name).toBeGreaterThan(0);
    }
  });

  it("the default profile is today's motion", () => {
    expect(TEMPERS.default).toEqual({ idleMinS: 2, idleMaxS: 8, eatS: 4, speed: 1 });
  });

  it('the personal factor is deterministic and different between animals', () => {
    expect(personalFactor(7)).toBe(personalFactor(7));
    const all = Array.from({ length: 50 }, (_, i) => personalFactor(i + 1));
    expect(new Set(all).size).toBeGreaterThan(40);
    for (const f of all) {
      expect(f).toBeGreaterThanOrEqual(0.9);
      expect(f).toBeLessThanOrEqual(1.1);
    }
  });

  it('the walk rate scales speed and clip together', () => {
    expect(walkRate(TEMPERS.calm, 7)).toBeCloseTo(0.8 * personalFactor(7));
  });
});

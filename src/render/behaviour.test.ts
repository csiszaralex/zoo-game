import { describe, expect, it } from 'vitest';
import { ALL_SPECIES } from '../data';
import { BEHAVIOURS, companyOf, nextStop, type Company } from './behaviour';
import { seeded } from './random';

const AREA = [1, 1] as const;
const LENGTH = 0.5;
const MATE = { x: 0.8, z: 0.8 };
const stops = (name: keyof typeof BEHAVIOURS, company: Company = 'none', others = [MATE]) => {
  const rand = seeded(1);
  return Array.from({ length: 400 }, () => nextStop(BEHAVIOURS[name], company, AREA, LENGTH, others, rand));
};
const meanDistance = (all: ReturnType<typeof stops>) => all.reduce((sum, p) => sum + Math.hypot(p.x - MATE.x, p.z - MATE.z), 0) / all.length;

describe('nextStop', () => {
  it('always stays in the area, alone in the habitat too', () => {
    for (const name of Object.keys(BEHAVIOURS) as (keyof typeof BEHAVIOURS)[]) {
      for (const p of [...stops(name, 'herd'), ...stops(name, 'solitary', [])]) {
        expect(Math.abs(p.x), name).toBeLessThanOrEqual(1);
        expect(Math.abs(p.z), name).toBeLessThanOrEqual(1);
      }
    }
  });

  it('a friendly animal goes beside the others, a loner away from them', () => {
    const usual = meanDistance(stops('greedy'));
    expect(meanDistance(stops('friendly'))).toBeLessThan(usual - 0.3);
    expect(meanDistance(stops('loner'))).toBeGreaterThan(usual + 0.3);
  });

  it('a herd keeps together and a solitary species apart, less than by personality', () => {
    const usual = meanDistance(stops('greedy'));
    expect(meanDistance(stops('greedy', 'herd'))).toBeLessThan(usual - 0.1);
    expect(meanDistance(stops('greedy', 'solitary'))).toBeGreaterThan(usual + 0.1);
    expect(meanDistance(stops('loner', 'herd'))).toBeGreaterThan(usual);
  });

  it('a curious animal looks out at the fence, a shy one keeps to the middle', () => {
    const out = stops('curious').filter((p) => p.look !== null);
    expect(out.length).toBeGreaterThan(300);
    for (const p of out) {
      expect(Math.max(Math.abs(p.x), Math.abs(p.z))).toBe(1);
      expect(Math.sin(p.look!) * p.x + Math.cos(p.look!) * p.z).toBeCloseTo(1);
    }
    expect(stops('shy').filter((p) => Math.max(Math.abs(p.x), Math.abs(p.z)) <= 0.4).length).toBeGreaterThan(320);
  });

  it('a cub goes beside its parent, a loner too', () => {
    const rand = seeded(1);
    const loner = Array.from({ length: 400 }, () => nextStop(BEHAVIOURS.loner, 'solitary', AREA, LENGTH, [MATE], rand, MATE));
    expect(meanDistance(loner)).toBeLessThan(meanDistance(stops('greedy')) - 0.2);
  });
});

describe('companyOf', () => {
  it('knows both kinds among the species', () => {
    expect(companyOf('zebra')).toBe('herd');
    expect(companyOf('tiger')).toBe('solitary');
    expect(companyOf('fox')).toBe('none');
    expect(ALL_SPECIES.filter((s) => companyOf(s.id) === 'herd')).toHaveLength(20);
    expect(ALL_SPECIES.filter((s) => companyOf(s.id) === 'solitary')).toHaveLength(12);
  });
});

import { describe, expect, it } from 'vitest';
import type { AnimalAnchors } from './CareEffects';
import { HERD_RADIUS, herdCentre, herdTarget } from './herd';
import type { Rand } from './random';

/** A Rand returning the given values in turn (the last one repeats). */
function sequence(...values: number[]): Rand {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)]!;
}

describe('herd', () => {
  it('no centre without fellows', () => {
    const a: AnimalAnchors = new Map([[1, { x: 0.5, z: 0.5, top: 1 }]]);
    expect(herdCentre(a, 1)).toBeNull();
  });

  it('the centre is the mean of the others', () => {
    const a: AnimalAnchors = new Map([
      [1, { x: 9, z: 9, top: 1 }],
      [2, { x: 1, z: 0, top: 1 }],
      [3, { x: -1, z: 2, top: 1 }],
    ]);
    expect(herdCentre(a, 1)).toEqual([0, 1]);
  });

  it('a herd target lies within the radius of the centre', () => {
    const rand = sequence(0.5, 0.3, 0.7); // first draw above HERD_FREE_CHANCE
    const [x, z] = herdTarget([0.2, -0.1], 2, 2, rand);
    expect(Math.hypot(x - 0.2, z + 0.1)).toBeLessThanOrEqual(HERD_RADIUS);
  });

  it('stays inside the area when the centre is at the fence', () => {
    for (let i = 0; i < 200; i++) {
      const [x, z] = herdTarget([1, 1], 1, 1);
      expect(Math.abs(x)).toBeLessThanOrEqual(1);
      expect(Math.abs(z)).toBeLessThanOrEqual(1);
    }
  });

  it('does not pile targets on the fence when the herd disc reaches past it', () => {
    for (let i = 0; i < 200; i++) {
      const [x, z] = herdTarget([1, 1], 1, 1);
      expect(Math.abs(x)).toBeLessThan(1);
      expect(Math.abs(z)).toBeLessThan(1);
    }
  });

  it('sometimes picks a free target, and always without a centre', () => {
    expect(herdTarget(null, 0, 0, sequence(0.5, 0.5))).toEqual([0, 0]);
    expect(herdTarget([5, 5], 0, 0, sequence(0.1, 0.5, 0.5))).toEqual([0, 0]); // free: randomPointInArea of a 0 area
  });
});

/** A source of uniform random numbers in [0, 1): Math.random, or a seeded one (seeded). */
export type Rand = () => number;

/** mulberry32: a small seeded PRNG, so a layout drawn from it stays the same across renders and reloads. */
export function seeded(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A uniform random number in [min, max) drawn from `rand` (Math.random by default). */
export const between = (min: number, max: number, rand: Rand = Math.random): number => min + rand() * (max - min);

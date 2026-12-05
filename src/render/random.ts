import { mulberry32 } from '../game/random';

/** A source of uniform random numbers in [0, 1): Math.random, or a seeded one (seeded). */
export type Rand = () => number;

/** A seeded PRNG (mulberry32), so a layout drawn from it stays the same across renders and reloads. */
export function seeded(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    const step = mulberry32(a);
    a = step.next;
    return step.value;
  };
}

/** A uniform random number in [min, max) drawn from `rand` (Math.random by default). */
export const between = (min: number, max: number, rand: Rand = Math.random): number => min + rand() * (max - min);

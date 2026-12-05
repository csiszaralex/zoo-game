import type { GameState } from './types';

/**
 * One step of mulberry32, a small seeded PRNG: the value for state `a` (in [0, 1)) and the next state. The game's own
 * draws (GameState.rng) and the render layer's fixed layouts (seeded, src/render/random.ts) both use it.
 */
export function mulberry32(a: number): { value: number; next: number } {
  const next = (a + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, next };
}

/** A number in [0, 1) from the game's random state, and the state advanced past it. */
export function drawRandom(state: GameState): { value: number; state: GameState } {
  const { value, next } = mulberry32(state.rng);
  return { value, state: { ...state, rng: next } };
}

/** A uniformly chosen item of `items` (not empty), and the state advanced past the draw. */
export function pickRandom<T>(state: GameState, items: readonly T[]): { item: T; state: GameState } {
  if (items.length === 0) throw new Error('pickRandom: no items');
  const draw = drawRandom(state);
  return { item: items[Math.floor(draw.value * items.length)]!, state: draw.state };
}

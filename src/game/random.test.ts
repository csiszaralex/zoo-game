import { describe, expect, it } from 'vitest';
import { seeded } from '../render/random';
import { drawRandom, mulberry32, pickRandom } from './random';
import { createNewGame } from './newGame';

describe('seeded random state', () => {
  it('mulberry32 is a pure step: the same state gives the same value', () => {
    expect(mulberry32(7)).toEqual(mulberry32(7));
    const { value } = mulberry32(7);
    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThan(1);
  });

  it('seeded (render) draws the same chain as mulberry32', () => {
    const rand = seeded(123);
    let a = 123;
    for (let i = 0; i < 3; i++) {
      const step = mulberry32(a);
      expect(rand()).toBe(step.value);
      a = step.next;
    }
  });

  it('a new game starts its random state from the seed', () => {
    expect(createNewGame(0, 'p', 42).rng).toBe(42);
  });

  it('drawRandom advances the state and leaves the input unchanged', () => {
    const s = createNewGame(0, 'p', 42);
    const first = drawRandom(s);
    const second = drawRandom(first.state);
    expect(first.value).not.toBe(second.value);
    expect(s.rng).toBe(42);
    expect(first.state.rng).not.toBe(42);
  });

  it('pickRandom picks an item and throws on an empty list', () => {
    const s = createNewGame(0, 'p', 42);
    const { item, state } = pickRandom(s, ['a', 'b', 'c']);
    expect(['a', 'b', 'c']).toContain(item);
    expect(state.rng).not.toBe(s.rng);
    expect(() => pickRandom(s, [])).toThrow();
  });
});

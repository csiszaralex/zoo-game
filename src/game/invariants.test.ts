import { describe, expect, it } from 'vitest';
import { ALL_SPECIES, ALL_STOCK, CARE_TYPES } from '../data';
import { applyCommand, type Command } from './commands';
import { createNewGame } from './newGame';
import type { GameState } from './types';

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('invariants', () => {
  it('invariant: 2000 random commands never make coins or stock negative', () => {
    const rnd = mulberry32(20261126);
    const int = (n: number): number => Math.floor(rnd() * n);
    const pick = <T>(xs: readonly T[]): T => xs[int(xs.length)] as T;
    const items = ALL_STOCK.map((s) => s.id);
    const speciesIds = ALL_SPECIES.map((s) => s.id);

    let state: GameState = { ...createNewGame(0, 'inv', 7), coins: 20_000, level: 10 };
    let now = 0;
    let successes = 0;

    const randomCommand = (): Command => {
      const ids = state.objects.map((o) => o.id);
      const habitats = state.objects.filter((o) => o.kind === 'habitat').map((o) => o.id);
      const anyId = (): number => (ids.length > 0 && rnd() < 0.9 ? pick(ids) : 9999);
      const habId = (): number => (habitats.length > 0 && rnd() < 0.9 ? pick(habitats) : 9999);
      const x = int(15);
      const y = 10 + int(5);
      switch (int(8)) {
        case 0:
          return { type: 'place', kind: 'path', x, y };
        case 1:
          return { type: 'place', kind: 'habitat', defId: pick(['meadow', 'forest', 'rocky']), x, y };
        case 2:
          return { type: 'buyStock', item: pick(items), amount: 1 + int(30) };
        case 3:
          return { type: 'buyAnimal', habitatId: habId(), speciesId: pick(speciesIds), sex: rnd() < 0.5 ? 'm' : 'f' };
        case 4: {
          const hid = habId();
          const h = state.objects.find((o) => o.id === hid);
          const animalId = h?.kind === 'habitat' && h.animals.length > 0 ? pick(h.animals).id : 9999;
          return { type: 'sellAnimal', habitatId: hid, animalId };
        }
        case 5:
        case 6:
          return { type: 'care', habitatId: habId(), care: pick(CARE_TYPES) };
        default:
          return rnd() < 0.5 ? { type: 'sell', id: anyId() } : { type: 'move', id: anyId(), x, y };
      }
    };

    for (let i = 0; i < 2000; i++) {
      now += int(40 * 60_000);
      const cmd = randomCommand();
      const before = structuredClone(state);
      const r = applyCommand(state, cmd, now);
      if (r.ok) {
        successes++;
        state = r.state;
      } else {
        // A failed command must leave the state untouched; which branch runs depends on the random command.
        // oxlint-disable-next-line vitest/no-conditional-expect
        expect(state).toEqual(before);
      }
      expect(state.coins).toBeGreaterThanOrEqual(0);
      for (const item of items) expect(state.stock[item]).toBeGreaterThanOrEqual(0);
    }
    expect(successes).toBeGreaterThan(200);
  });
});

import { describe, expect, it } from 'vitest';
import { ALL_DECORATIONS, ALL_HABITATS, ALL_SHOPS, ALL_SPECIES, ALL_STOCK, CARE_TYPES } from '../data';
import { migrate } from '../save/migrate';
import { applyCommand, type Command, type CommandError } from './commands';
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

const MIN = 60_000;

describe('invariants', () => {
  it('invariant: 4000 random commands never make coins or stock negative, and the end state round-trips migrate', () => {
    const rnd = mulberry32(20261126);
    const int = (n: number): number => Math.floor(rnd() * n);
    const pick = <T>(xs: readonly T[]): T => xs[int(xs.length)] as T;
    const items = ALL_STOCK.map((s) => s.id);
    const speciesIds = ALL_SPECIES.map((s) => s.id);
    const habitatIds = ALL_HABITATS.map((h) => h.id);
    const shopIds = ALL_SHOPS.map((s) => s.id);
    // The holidays' own have their rule tested in holiday.test.ts; the seed was picked for a stream without them.
    const decorIds = ALL_DECORATIONS.filter((d) => !d.holiday).map((d) => d.id);

    // Level 3 leaves some definitions locked until care XP levels the player up. The coins, filled up
    // every REFILL_EVERY commands, keep most purchases affordable, yet still run short now and then (notEnoughCoins).
    const REFILL_EVERY = 200;
    const REFILL = 15_000;
    let state: GameState = { ...createNewGame(0, 'inv', 7), coins: 0, level: 3 };
    let now = 0;
    let successes = 0;
    const failures = new Map<CommandError, number>();

    const randomCommand = (): Command => {
      const ids = state.objects.map((o) => o.id);
      const of = (kind: GameState['objects'][number]['kind']) => state.objects.filter((o) => o.kind === kind).map((o) => o.id);
      const habitats = of('habitat');
      const shops = of('shop');
      const anyId = (): number => (ids.length > 0 && rnd() < 0.9 ? pick(ids) : 9999);
      const habId = (): number => (habitats.length > 0 && rnd() < 0.9 ? pick(habitats) : 9999);
      // Mostly the lower rows (near the entrance, so paths connect), now and then anywhere or just outside.
      const x = rnd() < 0.05 ? int(17) - 1 : int(15);
      const y = rnd() < 0.05 ? int(17) - 1 : rnd() < 0.7 ? 9 + int(6) : int(15);
      switch (int(13)) {
        case 0:
        case 1:
          return { type: 'place', kind: 'path', x, y };
        case 2:
          return { type: 'place', kind: 'habitat', defId: pick(habitatIds), x, y };
        case 3:
          return rnd() < 0.5
            ? { type: 'place', kind: 'shop', defId: pick(shopIds), x, y }
            : { type: 'place', kind: 'decor', defId: pick(decorIds), x, y };
        case 4:
          return rnd() < 0.5
            ? { type: 'buyStock', item: pick(items), amount: 1 + int(20) }
            : { type: 'care', habitatId: habId(), care: pick(CARE_TYPES), buyMissing: true };
        case 5:
        case 12: {
          // Mostly the species already living there, so habitats also fill up (habitatFull).
          const hid = habId();
          const h = state.objects.find((o) => o.id === hid);
          const resident = h?.kind === 'habitat' ? h.animals[0]?.speciesId : undefined;
          const speciesId = resident !== undefined && rnd() < 0.6 ? resident : pick(speciesIds);
          return { type: 'buyAnimal', habitatId: hid, speciesId, sex: rnd() < 0.5 ? 'm' : 'f' };
        }
        case 6: {
          const hid = habId();
          const h = state.objects.find((o) => o.id === hid);
          const animalId = h?.kind === 'habitat' && h.animals.length > 0 ? pick(h.animals).id : 9999;
          return { type: 'sellAnimal', habitatId: hid, animalId };
        }
        case 7:
        case 8:
          if (rnd() < 0.2) return { type: 'convertHabitat', habitatId: habId(), to: pick(habitatIds) };
          return { type: 'care', habitatId: habId(), care: pick(CARE_TYPES) };
        case 9:
          return { type: 'collect', target: rnd() < 0.4 ? 'main' : shops.length > 0 && rnd() < 0.9 ? pick(shops) : anyId() };
        case 10:
          return { type: 'sell', id: anyId() };
        default:
          return { type: 'move', id: anyId(), x, y };
      }
    };

    for (let i = 0; i < 4000; i++) {
      if (i % REFILL_EVERY === 0) state = { ...state, coins: state.coins + REFILL };
      // Mostly forward; one step in ten moves the clock back (a device clock correction).
      now += rnd() < 0.1 ? -int(60 * MIN) : int(40 * MIN);
      const cmd = randomCommand();
      const before = structuredClone(state);
      const r = applyCommand(state, cmd, now);
      if (r.ok) {
        successes++;
        state = r.state;
      } else {
        failures.set(r.error, (failures.get(r.error) ?? 0) + 1);
        // A failed command must leave the state untouched; which branch runs depends on the random command.
        // oxlint-disable-next-line vitest/no-conditional-expect
        expect(state).toEqual(before);
      }
      expect(state.coins).toBeGreaterThanOrEqual(0);
      for (const item of items) expect(state.stock[item]).toBeGreaterThanOrEqual(0);
    }

    expect(successes).toBeGreaterThan(1000);
    // The stream reaches the coin, stock, unlock and grid refusals, not only notFound and occupied.
    const reached: readonly CommandError[] = [
      'notEnoughCoins',
      'notEnoughStock',
      'stockFull',
      'habitatFull',
      'habitatNotEmpty',
      'locked',
      'needsPath',
      'nothingToCollect',
    ];
    for (const e of reached) {
      expect(failures.get(e) ?? 0, e).toBeGreaterThan(0);
    }
    expect(migrate(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });
});

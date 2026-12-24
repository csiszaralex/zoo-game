import { describe, expect, it } from 'vitest';
import { CARE_MIN_EMPTINESS, getSpecies, type CareType } from '../data';
import { applyCommand, type Command } from './commands';
import { stockCost } from './economy';
import { firstCareOfDay, habitatNeeds } from './meters';
import { createNewGame } from './newGame';
import { SOLD_CUB } from './testAnimal';
import type { GameState, HabitatObj } from './types';

const T0 = 1_000_000;
const zebra = getSpecies('zebra');

function ok(state: GameState, cmd: Command, now = T0): GameState {
  const r = applyCommand(state, cmd, now);
  if (!r.ok) throw new Error(`expected ok, got ${r.error}`);
  return r.state;
}
function err(state: GameState, cmd: Command, now = T0): string {
  const r = applyCommand(state, cmd, now);
  if (r.ok) throw new Error('expected failure');
  return r.error;
}
const habitat = (s: GameState): HabitatObj => s.objects.find((o) => o.kind === 'habitat') as HabitatObj;

/** Habitat with `n` zebras, `grass` grass and `water` water in stock; not the zoo's first animals, which arrive hungry. */
function setup(n: number, grass: number, water: number): GameState {
  let s: GameState = { ...createNewGame(T0, 'p1', 1), coins: 100_000, studbook: [SOLD_CUB] };
  s = ok(s, { type: 'place', kind: 'habitat', defId: 'meadow', x: 0, y: 0 });
  const id = habitat(s).id;
  for (let i = 0; i < n; i++) {
    s = ok(s, { type: 'buyAnimal', habitatId: id, speciesId: 'zebra', sex: i % 2 ? 'f' : 'm' });
  }
  if (grass > 0) s = ok(s, { type: 'buyStock', item: 'grass', amount: grass });
  if (water > 0) s = ok(s, { type: 'buyStock', item: 'water', amount: water });
  return s;
}
const EMPTY_AT = T0 + zebra.drainMs.feed;

describe('animals', () => {
  it('first animal fixes the species and fills the meters', () => {
    const s = setup(1, 0, 0);
    const h = habitat(s);
    expect(h.animals).toHaveLength(1);
    expect(h.animals[0]?.speciesId).toBe('zebra');
    expect(h.meters.feed.lastFilledAt).toBe(T0);
    expect(err(s, { type: 'buyAnimal', habitatId: h.id, speciesId: 'donkey', sex: 'm' })).toBe('locked');
  });

  it('other species in a used habitat fails with wrongSpecies, full habitat with habitatFull', () => {
    let s = setup(1, 0, 0);
    s = { ...s, level: 9 };
    const id = habitat(s).id;
    expect(err(s, { type: 'buyAnimal', habitatId: id, speciesId: 'wolf', sex: 'm' })).toBe('wrongSpecies');
    for (let i = 1; i < zebra.maxAdults; i++) {
      s = ok(s, { type: 'buyAnimal', habitatId: id, speciesId: 'zebra', sex: 'f' });
    }
    expect(err(s, { type: 'buyAnimal', habitatId: id, speciesId: 'zebra', sex: 'f' })).toBe('habitatFull');
  });

  it('unknown habitat or species fails with notFound; poor player with notEnoughCoins', () => {
    const s = setup(0, 0, 0);
    const id = habitat(s).id;
    expect(err(s, { type: 'buyAnimal', habitatId: 999, speciesId: 'zebra', sex: 'm' })).toBe('notFound');
    expect(err(s, { type: 'buyAnimal', habitatId: id, speciesId: 'dragon', sex: 'm' })).toBe('notFound');
    const poor = { ...s, coins: zebra.cost - 1 };
    expect(err(poor, { type: 'buyAnimal', habitatId: id, speciesId: 'zebra', sex: 'm' })).toBe('notEnoughCoins');
  });

  it('selling an animal refunds resale and the emptied habitat accepts another species', () => {
    let s = { ...setup(1, 0, 0), level: 9 };
    const h = habitat(s);
    const before = s.coins;
    s = ok(s, { type: 'sellAnimal', habitatId: h.id, animalId: h.animals[0]!.id });
    expect(s.coins).toBe(before + zebra.resale);
    expect(habitat(s).animals).toHaveLength(0);
    ok(s, { type: 'buyAnimal', habitatId: h.id, speciesId: 'wolf', sex: 'm' });
    expect(err(s, { type: 'sellAnimal', habitatId: h.id, animalId: 12345 })).toBe('notFound');
  });
});

describe('care', () => {
  it('feeding 3 zebras at an empty meter consumes 3 portions of grass and grants 3 * xp.feed', () => {
    const s = setup(3, 10, 0);
    const r = applyCommand(s, { type: 'care', habitatId: habitat(s).id, care: 'feed' }, EMPTY_AT);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.stock.grass).toBe(10 - 3 * zebra.feedUnits);
    expect(r.events[0]).toEqual({
      type: 'xpGained',
      amount: 3 * zebra.xp.feed,
      habitatId: habitat(s).id,
      care: 'feed',
    });
    expect(habitat(r.state).meters.feed.lastFilledAt).toBe(EMPTY_AT);
  });

  it('feeding with only 2 grass for 3 zebras fails with notEnoughStock and consumes nothing', () => {
    const s = setup(3, 2, 0);
    expect(err(s, { type: 'care', habitatId: habitat(s).id, care: 'feed' }, EMPTY_AT)).toBe('notEnoughStock');
  });

  it('buyMissing buys just the units the stock lacks and uses them at once', () => {
    // A high level, so the care XP brings no level-up coins.
    const s = { ...setup(3, 2, 0), level: 30 };
    const cmd = { type: 'care', habitatId: habitat(s).id, care: 'feed', buyMissing: true } as const;
    const cost = stockCost('grass', 3 * zebra.feedUnits - 2);
    const r = applyCommand({ ...s, coins: cost }, cmd, EMPTY_AT);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.coins).toBe(0);
    expect(r.state.stock.grass).toBe(0);
    expect(habitat(r.state).meters.feed.lastFilledAt).toBe(EMPTY_AT);
    expect(err({ ...s, coins: cost - 1 }, cmd, EMPTY_AT)).toBe('notEnoughCoins');
  });

  it('buyMissing buys nothing when the stock is enough', () => {
    const s = { ...setup(3, 10, 0), level: 30 };
    const r = applyCommand(s, { type: 'care', habitatId: habitat(s).id, care: 'feed', buyMissing: true }, EMPTY_AT);
    expect(r.ok && [r.state.coins, r.state.stock.grass]).toEqual([s.coins, 10 - 3 * zebra.feedUnits]);
  });

  it('watering uses waterUnits per animal', () => {
    const s = setup(3, 0, 10);
    const r = applyCommand(s, { type: 'care', habitatId: habitat(s).id, care: 'water' }, T0 + zebra.drainMs.water);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.stock.water).toBe(10 - 3 * zebra.waterUnits);
  });

  it('care right after filling fails with notNeeded', () => {
    const s = setup(3, 10, 10);
    expect(err(s, { type: 'care', habitatId: habitat(s).id, care: 'feed' })).toBe('notNeeded');
    expect(err(s, { type: 'care', habitatId: 999, care: 'feed' })).toBe('notFound');
  });

  it('care in an empty habitat fails with notNeeded', () => {
    const s = setup(0, 10, 10);
    expect(err(s, { type: 'care', habitatId: habitat(s).id, care: 'feed' }, EMPTY_AT)).toBe('notNeeded');
  });

  it('care just below CARE_MIN_EMPTINESS fails, just above succeeds', () => {
    const s = setup(1, 10, 10);
    const id = habitat(s).id;
    const at = (e: number): number => T0 + zebra.drainMs.cuddle * e;
    expect(err(s, { type: 'care', habitatId: id, care: 'cuddle' }, at(CARE_MIN_EMPTINESS * 0.9))).toBe('notNeeded');
    ok(s, { type: 'care', habitatId: id, care: 'cuddle' }, at(CARE_MIN_EMPTINESS * 1.1));
  });

  it('cuddle grants xp without consuming stock', () => {
    const s = setup(2, 5, 5);
    const r = applyCommand(s, { type: 'care', habitatId: habitat(s).id, care: 'cuddle' }, T0 + zebra.drainMs.cuddle);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.stock).toEqual(s.stock);
    expect(r.events[0]).toMatchObject({ type: 'xpGained', amount: 2 * zebra.xp.cuddle, care: 'cuddle' });
  });
});

describe('the first care of the day', () => {
  // 10:00 on a day; the habitat's meters are set by hand.
  const DAY = 86_400_000;
  const now = 20_000 * DAY + 10 * 3_600_000;
  const filledAt = (at: number) => {
    const s = setup(2, 100, 100);
    const h = habitat(s);
    const meters = { ...h.meters, cuddle: { lastFilledAt: at }, groom: { lastFilledAt: at } };
    return { ...s, objects: s.objects.map((o) => (o.id === h.id ? { ...h, meters } : o)) } as GameState;
  };
  const xpOf = (s: GameState, care: CareType, at: number) => {
    const r = applyCommand(s, { type: 'care', habitatId: habitat(s).id, care }, at);
    if (!r.ok) throw new Error(r.error);
    const gain = r.events.find((e) => e.type === 'xpGained');
    return { state: r.state, xp: gain?.type === 'xpGained' ? gain.amount : 0 };
  };

  it('pays double, each kind on its own, and only once', () => {
    const fed = xpOf(filledAt(now - DAY), 'cuddle', now);
    expect(fed.xp).toBe(2 * 2 * zebra.xp.cuddle);
    const later = now + zebra.drainMs.cuddle;
    expect(Math.floor(later / DAY)).toBe(20_000);
    expect(xpOf(fed.state, 'cuddle', later).xp).toBe(2 * zebra.xp.cuddle);
    expect(firstCareOfDay(habitat(fed.state), 'groom', now)).toBe(true);
  });

  it('starts at midnight UTC and does not grow over skipped days', () => {
    const h = habitat(filledAt(20_001 * DAY - 1));
    expect(firstCareOfDay(h, 'cuddle', 20_001 * DAY - 1)).toBe(false);
    expect(firstCareOfDay(h, 'cuddle', 20_001 * DAY)).toBe(true);
    expect(xpOf(filledAt(now - 9 * DAY), 'cuddle', now).xp).toBe(2 * 2 * zebra.xp.cuddle);
  });
});

describe('habitatNeeds', () => {
  it('returns emptiness per meter and 0 for an empty habitat', () => {
    const s = setup(1, 0, 0);
    const h = habitat(s);
    const needs = habitatNeeds(h, T0 + zebra.drainMs.feed / 2);
    expect(needs.feed).toBeCloseTo(0.5);
    expect(needs.water).toBe(1);
    expect(habitatNeeds({ ...h, animals: [] }, T0 + 1e12)).toEqual({ feed: 0, water: 0, groom: 0, cuddle: 0 });
  });

  it('feeding at half emptiness uses half the stock', () => {
    const s = setup(2, 10, 0);
    const r = applyCommand(s, { type: 'care', habitatId: habitat(s).id, care: 'feed' }, T0 + zebra.drainMs.feed / 2);
    if (!r.ok) throw new Error(r.error);
    // Two zebras at half emptiness: one full portion.
    expect(r.state.stock.grass).toBe(10 - zebra.feedUnits);
  });

  it('feeding just above the threshold still uses one unit', () => {
    const s = setup(1, 10, 0);
    // One ms past the threshold: exactly at it, floating point leaves the emptiness a hair below.
    const at = T0 + Math.ceil(zebra.drainMs.feed * CARE_MIN_EMPTINESS) + 1;
    const r = applyCommand(s, { type: 'care', habitatId: habitat(s).id, care: 'feed' }, at);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.stock.grass).toBe(9);
  });
});

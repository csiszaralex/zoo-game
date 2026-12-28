import { describe, expect, it } from 'vitest';
import { BASE_RULES, BREEDING, BREEDING_CENTRE, CARE_TYPES, CENTRE_SLOTS, ENTRANCE, FIRST_PAIRING_MS, MAX_NAME_LENGTH, getPath, getShop, getSpecies, START_COINS, START_PREMIUM, namesFor } from '../data';
import { applyCommand, type Command } from './commands';
import { fillCost, pendingShop, shopTileLimit } from './economy';
import { createNewGame } from './newGame';
import { SAVE_VERSION } from './saveVersion';
import { drawBoughtGenes } from './genetics';
import { fullMeters, habitatNeeds } from './meters';
import { SOLD_CUB, testAnimal, testHabitat, testPath } from './testAnimal';
import type { CareType, GeneDef } from '../data';
import type { CentreObj, GameState, HabitatObj } from './types';

const DIRT = getPath('dirt');

const NOW = 1_000_000_000;
const DAY = 24 * 60 * 60 * 1000;
const fresh = (): GameState => createNewGame(NOW, 'p1', 42);

function ok(state: GameState, cmd: Command, now = NOW): GameState {
  const r = applyCommand(state, cmd, now);
  if (!r.ok) throw new Error(`expected ok, got ${r.error}`);
  return r.state;
}

describe('createNewGame', () => {
  it('new game starts with START_COINS, START_PREMIUM, level 1, xp 0, empty grid, stock at 0', () => {
    const s = fresh();
    expect(s).toMatchObject({
      version: SAVE_VERSION,
      playerId: 'p1',
      createdAt: NOW,
      seed: 42,
      coins: START_COINS,
      premium: START_PREMIUM,
      level: 1,
      xp: 0,
      objects: [],
      nextId: 1,
      mainBuilding: { lastCollectedAt: NOW, since: NOW, settledAt: NOW, banked: 0 },
    });
    expect(s.stock).toEqual({ grass: 0, meat: 0, grain: 0, fish: 0, fruit: 0, water: 0 });
  });
});

describe('place', () => {
  it('placing a habitat deducts its cost and assigns nextId', () => {
    const s = ok(fresh(), { type: 'place', kind: 'habitat', defId: 'meadow', x: 0, y: 0 });
    expect(s.coins).toBe(START_COINS - 100);
    expect(s.nextId).toBe(2);
    expect(s.objects[0]).toMatchObject({
      id: 1,
      kind: 'habitat',
      defId: 'meadow',
      animals: [],
      meters: {
        feed: { lastFilledAt: NOW },
        water: { lastFilledAt: NOW },
        groom: { lastFilledAt: NOW },
        cuddle: { lastFilledAt: NOW },
      },
    });
  });

  it('placing a locked item fails with locked', () => {
    const r = applyCommand(fresh(), { type: 'place', kind: 'habitat', defId: 'forest', x: 0, y: 0 }, NOW);
    expect(r).toEqual({ ok: false, error: 'locked', level: 4 });
  });

  it('without enough coins fails with notEnoughCoins and state is unchanged', () => {
    const s = { ...fresh(), coins: 10 };
    const before = structuredClone(s);
    const r = applyCommand(s, { type: 'place', kind: 'habitat', defId: 'meadow', x: 0, y: 0 }, NOW);
    expect(r).toEqual({ ok: false, error: 'notEnoughCoins' });
    expect(s).toEqual(before);
  });

  it('unknown or missing defId fails with notFound; path ignores defId', () => {
    expect(applyCommand(fresh(), { type: 'place', kind: 'shop', x: 0, y: 0 }, NOW)).toEqual({
      ok: false,
      error: 'notFound',
    });
    expect(applyCommand(fresh(), { type: 'place', kind: 'decor', defId: 'nope', x: 0, y: 0 }, NOW)).toEqual({
      ok: false,
      error: 'notFound',
    });
    const s = ok(fresh(), { type: 'place', kind: 'path', x: 7, y: 13 });
    expect(s.coins).toBe(START_COINS - DIRT.cost);
    expect(s.objects[0]).toEqual(testPath(1, 7, 13));
  });

  it('grid errors are reported, pathOnly decor needs a path', () => {
    expect(applyCommand(fresh(), { type: 'place', kind: 'path', x: 7, y: 14 }, NOW)).toEqual({
      ok: false,
      error: 'entranceBlocked',
    });
    const lvl3 = { ...fresh(), level: 3 };
    expect(applyCommand(lvl3, { type: 'place', kind: 'decor', defId: 'bench', x: 3, y: 3 }, NOW)).toEqual({
      ok: false,
      error: 'needsPath',
    });
    const withPath = ok(lvl3, { type: 'place', kind: 'path', x: 3, y: 3 });
    const s = ok(withPath, { type: 'place', kind: 'decor', defId: 'bench', x: 3, y: 3 });
    expect(s.objects).toHaveLength(2);
  });

  it('a new shop gets lastCollectedAt = now', () => {
    const s = ok({ ...fresh(), level: 2 }, { type: 'place', kind: 'shop', defId: 'feedingStation', x: 1, y: 1 }, 5);
    expect(s.objects[0]).toMatchObject({ kind: 'shop', lastCollectedAt: 5 });
  });

  it('a shop over the shop tile limit fails with shopLimit and changes nothing', () => {
    // Level 2: two tiles (shopTileLimit).
    let s: GameState = { ...fresh(), level: 2, coins: 1_000_000 };
    s = ok(s, { type: 'place', kind: 'shop', defId: 'feedingStation', x: 1, y: 1 });
    s = ok(s, { type: 'place', kind: 'shop', defId: 'feedingStation', x: 3, y: 1 });
    expect(applyCommand(s, { type: 'place', kind: 'shop', defId: 'feedingStation', x: 5, y: 1 }, NOW)).toEqual({
      ok: false,
      error: 'shopLimit',
    });
  });

  it('a 2x2 shop counts four tiles against the limit', () => {
    // Level 12: six tiles; three stations and a restaurant would be seven.
    let s: GameState = { ...fresh(), level: 12, coins: 1_000_000 };
    for (const x of [1, 3, 5]) s = ok(s, { type: 'place', kind: 'shop', defId: 'feedingStation', x, y: 1 });
    expect(applyCommand(s, { type: 'place', kind: 'shop', defId: 'restaurant', x: 1, y: 4 }, NOW)).toEqual({
      ok: false,
      error: 'shopLimit',
    });
    const two = ok({ ...fresh(), level: 12, coins: 1_000_000 }, { type: 'place', kind: 'shop', defId: 'feedingStation', x: 1, y: 1 });
    const full = ok(ok(two, { type: 'place', kind: 'shop', defId: 'feedingStation', x: 3, y: 1 }), {
      type: 'place',
      kind: 'shop',
      defId: 'restaurant',
      x: 1,
      y: 4,
    });
    expect(full.objects.filter((o) => o.kind === 'shop')).toHaveLength(3);
  });

  it('a zoo over the shop tile limit (an older save) keeps its shops and may move them', () => {
    const shops = [1, 3, 5].map((x, i) => ({ id: i + 1, kind: 'shop' as const, x, y: 1, defId: 'feedingStation', lastCollectedAt: NOW }));
    const over: GameState = { ...fresh(), level: 2, objects: shops, nextId: 4 };
    expect(ok(over, { type: 'move', id: 1, x: 1, y: 3 }).objects[0]).toMatchObject({ x: 1, y: 3 });
  });

  it('new game premium is START_PREMIUM', () => {
    expect(fresh().premium).toBe(START_PREMIUM);
  });
});

describe('move', () => {
  it('moves for free, rejects paths and unknown ids, validates the target', () => {
    const placed = ok(fresh(), { type: 'place', kind: 'habitat', defId: 'meadow', x: 0, y: 0 });
    const moved = ok(placed, { type: 'move', id: 1, x: 1, y: 0 }); // overlaps itself: ignoreId
    expect(moved.coins).toBe(placed.coins);
    expect(moved.objects[0]).toMatchObject({ x: 1, y: 0 });
    expect(applyCommand(placed, { type: 'move', id: 9, x: 3, y: 3 }, NOW)).toEqual({ ok: false, error: 'notFound' });
    expect(applyCommand(placed, { type: 'move', id: 1, x: 14, y: 14 }, NOW)).toEqual({
      ok: false,
      error: 'outOfBounds',
    });
    const withPath = ok(placed, { type: 'place', kind: 'path', x: 5, y: 5 });
    expect(applyCommand(withPath, { type: 'move', id: 2, x: 6, y: 5 }, NOW)).toEqual({
      ok: false,
      error: 'notFound',
    });
  });

  it('a pathOnly decor can only move onto a path', () => {
    let s = { ...fresh(), level: 3 };
    s = ok(s, { type: 'place', kind: 'path', x: 3, y: 3 });
    s = ok(s, { type: 'place', kind: 'decor', defId: 'bench', x: 3, y: 3 });
    expect(applyCommand(s, { type: 'move', id: 2, x: 4, y: 3 }, NOW)).toEqual({ ok: false, error: 'needsPath' });
  });
});

describe('sell', () => {
  it('selling refunds resale; selling a habitat with animals fails with habitatNotEmpty', () => {
    const placed = ok(fresh(), { type: 'place', kind: 'habitat', defId: 'meadow', x: 0, y: 0 });
    const sold = ok(placed, { type: 'sell', id: 1 });
    expect(sold.coins).toBe(placed.coins + 20);
    expect(sold.objects).toHaveLength(0);

    const occupied: GameState = structuredClone(placed);
    const h = occupied.objects[0];
    if (h?.kind !== 'habitat') throw new Error('test setup');
    h.animals.push(testAnimal(5, 'x', 'm'));
    expect(applyCommand(occupied, { type: 'sell', id: 1 }, NOW)).toEqual({ ok: false, error: 'habitatNotEmpty' });
    expect(applyCommand(occupied, { type: 'sell', id: 77 }, NOW)).toEqual({ ok: false, error: 'notFound' });
  });

  it('sells a dirt path for its resale, but not under a pathOnly decor', () => {
    let s = { ...fresh(), level: 3 };
    s = ok(s, { type: 'place', kind: 'path', x: 3, y: 3 });
    s = ok(s, { type: 'place', kind: 'decor', defId: 'bench', x: 3, y: 3 });
    expect(applyCommand(s, { type: 'sell', id: 1 }, NOW)).toEqual({ ok: false, error: 'decorOnPath' });
    const afterBench = ok(s, { type: 'sell', id: 2 });
    const afterPath = ok(afterBench, { type: 'sell', id: 1 });
    expect(afterPath.coins).toBe(afterBench.coins + DIRT.resale);
  });
});

describe('turn', () => {
  it('a shop is placed turned, and four turns bring it back; nothing else about the zoo changes', () => {
    const placed = ok({ ...fresh(), level: 2 }, { type: 'place', kind: 'shop', defId: 'feedingStation', x: 1, y: 1, turn: 3 });
    expect(placed.objects[0]).toMatchObject({ turn: 3 });
    const once = ok(placed, { type: 'turn', id: 1 });
    expect(once).toEqual({ ...placed, objects: [{ ...placed.objects[0], turn: 0 }] });
    let s = placed;
    for (let i = 0; i < 4; i++) s = ok(s, { type: 'turn', id: 1 });
    expect(s).toEqual(placed);
  });

  it('a decoration that never turned starts from its first position, and keeps its turn when moved', () => {
    const s = ok(ok(fresh(), { type: 'place', kind: 'decor', defId: 'rock', x: 2, y: 2 }), { type: 'turn', id: 1 });
    expect(ok(s, { type: 'move', id: 1, x: 4, y: 4 }).objects[0]).toMatchObject({ x: 4, y: 4, turn: 1 });
  });

  it('nothing else turns', () => {
    const s = ok(ok(fresh(), { type: 'place', kind: 'habitat', defId: 'meadow', x: 0, y: 0 }), { type: 'place', kind: 'path', x: 5, y: 5 });
    for (const id of [1, 2, 99]) expect(applyCommand(s, { type: 'turn', id }, NOW)).toEqual({ ok: false, error: 'notFound' });
  });
});

describe('sale and purchase events', () => {
  const events = (state: GameState, cmd: Command) => {
    const r = applyCommand(state, cmd, NOW);
    if (!r.ok) throw new Error(r.error);
    return r.events;
  };

  it('selling an object or an animal reports the coins it brought', () => {
    const placed = ok(fresh(), { type: 'place', kind: 'habitat', defId: 'meadow', x: 0, y: 0 });
    expect(events(placed, { type: 'sell', id: 1 })).toEqual([{ type: 'sold', coins: 20, sale: { kind: 'object', object: placed.objects[0], coins: 20, shopTiles: 0 } }]);
    const stocked = ok({ ...placed, coins: 100_000 }, { type: 'buyAnimal', habitatId: 1, speciesId: 'zebra', sex: 'm' });
    const before = stocked.coins;
    const animal = (stocked.objects[0] as HabitatObj).animals[0]!;
    const animalId = animal.id;
    const after = applyCommand(stocked, { type: 'sellAnimal', habitatId: 1, animalId }, NOW);
    if (!after.ok) throw new Error(after.error);
    const coins = after.state.coins - before;
    expect(after.events).toEqual([{ type: 'sold', coins, sale: { kind: 'animal', habitatId: 1, animal, careBonusUntil: 0, coins } }]);
  });

  it('buying an animal names it; buying stock reports the item and the amount', () => {
    const placed = ok({ ...fresh(), coins: 100_000 }, { type: 'place', kind: 'habitat', defId: 'meadow', x: 0, y: 0 });
    const r = applyCommand(placed, { type: 'buyAnimal', habitatId: 1, speciesId: 'zebra', sex: 'f' }, NOW);
    if (!r.ok) throw new Error(r.error);
    const animal = (r.state.objects[0] as HabitatObj).animals[0]!;
    expect(r.events).toEqual([{ type: 'animalBought', habitatId: 1, animalId: animal.id, speciesId: 'zebra', name: animal.name }]);
    expect(events(fresh(), { type: 'buyStock', item: 'meat', amount: 10 })).toEqual([{ type: 'stockBought', item: 'meat', amount: 10 }]);
  });
});

describe('big decorations', () => {
  it('a 3x3 pond needs nine free tiles', () => {
    const s = { ...fresh(), level: 18, coins: 10_000 };
    const rocky = ok(s, { type: 'place', kind: 'decor', defId: 'rock', x: 2, y: 2 });
    expect(applyCommand(rocky, { type: 'place', kind: 'decor', defId: 'pond', x: 0, y: 0 }, NOW)).toEqual({ ok: false, error: 'occupied' });
    const pond = ok(s, { type: 'place', kind: 'decor', defId: 'pond', x: 0, y: 0 });
    expect(pond.objects[0]).toMatchObject({ defId: 'pond', x: 0, y: 0 });
    expect(applyCommand(pond, { type: 'place', kind: 'decor', defId: 'rock', x: 3, y: 2 }, NOW).ok).toBe(true);
  });
});

describe('street furniture', () => {
  const onPath = (): GameState => ok({ ...fresh(), level: 10, coins: 10_000 }, { type: 'place', kind: 'path', x: 3, y: 3 });

  it('a lantern needs a path tile now', () => {
    const r = applyCommand({ ...fresh(), level: 10, coins: 10_000 }, { type: 'place', kind: 'decor', defId: 'lantern', x: 3, y: 3 }, NOW);
    expect(r).toEqual({ ok: false, error: 'needsPath' });
  });

  it('one piece of furniture per path tile', () => {
    const s = ok(onPath(), { type: 'place', kind: 'decor', defId: 'bin', x: 3, y: 3 });
    expect(applyCommand(s, { type: 'place', kind: 'decor', defId: 'lantern', x: 3, y: 3 }, NOW)).toEqual({ ok: false, error: 'occupied' });
  });

  it('a placed bin starts empty', () => {
    const s = ok(onPath(), { type: 'place', kind: 'decor', defId: 'bin', x: 3, y: 3 });
    expect(s.objects.find((o) => o.kind === 'decor')).toMatchObject({ defId: 'bin', fill: 0 });
  });
});

describe('fillStock', () => {
  const items = ['water', 'grass', 'meat'] as const;

  it('buys what each item lacks, at the price of buying them one by one, and leaves the others alone', () => {
    const s = { ...fresh(), coins: 5000, stock: { ...fresh().stock, water: 395, grass: 200, meat: 0 } };
    const filled = ok(s, { type: 'fillStock', items });
    expect(filled.stock).toEqual({ ...s.stock, water: 400, meat: 200 });
    const oneByOne = ok(ok(s, { type: 'buyStock', item: 'water', amount: 5 }), { type: 'buyStock', item: 'meat', amount: 200 });
    expect(filled.coins).toBe(oneByOne.coins);
    expect(fillCost(s, items)).toBe(5000 - filled.coins);
    expect(applyCommand(s, { type: 'fillStock', items }, NOW)).toMatchObject({ ok: true, events: [{ type: 'stockFilled' }] });
  });

  it('buys nothing when the coins do not cover all of it, or when all is full', () => {
    const s = { ...fresh(), stock: { ...fresh().stock, water: 400, grass: 0, meat: 0 } };
    const cost = fillCost(s, items);
    expect(applyCommand({ ...s, coins: cost - 1 }, { type: 'fillStock', items }, NOW)).toEqual({ ok: false, error: 'notEnoughCoins' });
    expect(ok({ ...s, coins: cost }, { type: 'fillStock', items }).coins).toBe(0);
    expect(applyCommand(s, { type: 'fillStock', items: ['water'] }, NOW)).toEqual({ ok: false, error: 'stockFull' });
  });
});

describe('buyStock', () => {
  it('buyStock adds units and deducts their stockCost; exceeding baseCapacity fails with stockFull', () => {
    const s = ok(fresh(), { type: 'buyStock', item: 'meat', amount: 10 });
    expect(s.stock.meat).toBe(10);
    expect(s.coins).toBe(START_COINS - 60);
    expect(applyCommand(s, { type: 'buyStock', item: 'meat', amount: 191 }, NOW)).toEqual({
      ok: false,
      error: 'stockFull',
    });
    expect(applyCommand({ ...s, coins: 1 }, { type: 'buyStock', item: 'meat', amount: 5 }, NOW)).toEqual({
      ok: false,
      error: 'notEnoughCoins',
    });
  });

  it('a bulk purchase needs only the discounted price', () => {
    const s = { ...fresh(), coins: 900 };
    expect(ok(s, { type: 'buyStock', item: 'meat', amount: 200 }).coins).toBe(0);
    expect(applyCommand({ ...s, coins: 899 }, { type: 'buyStock', item: 'meat', amount: 200 }, NOW)).toEqual({
      ok: false,
      error: 'notEnoughCoins',
    });
  });

  it('a 200 pack does not fit on top of any food without a storage', () => {
    const s = ok({ ...fresh(), coins: 5000 }, { type: 'buyStock', item: 'meat', amount: 10 });
    expect(applyCommand(s, { type: 'buyStock', item: 'meat', amount: 200 }, NOW)).toEqual({ ok: false, error: 'stockFull' });
  });

  it('throws on a non-positive or non-integer amount', () => {
    expect(() => applyCommand(fresh(), { type: 'buyStock', item: 'meat', amount: 0 }, NOW)).toThrow();
    expect(() => applyCommand(fresh(), { type: 'buyStock', item: 'meat', amount: 1.5 }, NOW)).toThrow();
  });
});

describe('applyCommand', () => {
  it('never mutates its input', () => {
    let s = fresh();
    s = ok(s, { type: 'place', kind: 'habitat', defId: 'meadow', x: 0, y: 0 });
    s = ok(s, { type: 'place', kind: 'path', x: 5, y: 5 });
    const before = structuredClone(s);
    const cmds: Command[] = [
      { type: 'place', kind: 'path', x: 6, y: 5 },
      { type: 'move', id: 1, x: 2, y: 2 },
      { type: 'sell', id: 1 },
      { type: 'sell', id: 2 },
      { type: 'buyStock', item: 'grass', amount: 3 },
    ];
    for (const c of cmds) {
      applyCommand(s, c, NOW);
      expect(s).toEqual(before);
    }
  });
});

describe('buyAnimal of a species whose model arrived last', () => {
  it('a level 21 player buys a bison for an empty meadow', () => {
    const s = ok({ ...fresh(), coins: 100_000, level: 21 }, { type: 'place', kind: 'habitat', defId: 'meadow', x: 0, y: 0 });
    const bought = ok(s, { type: 'buyAnimal', habitatId: 1, speciesId: 'bison', sex: 'f' });
    expect((bought.objects[0] as HabitatObj).animals.map((a) => a.speciesId)).toEqual(['bison']);
  });
});

describe('animal identity', () => {
  const withHabitat = (): GameState => ok({ ...fresh(), coins: 10_000 }, { type: 'place', kind: 'habitat', defId: 'savanna', x: 0, y: 0 });
  const buy = (s: GameState, sex: 'm' | 'f' = 'f') => ok(s, { type: 'buyAnimal', habitatId: 1, speciesId: 'zebra', sex });
  const animals = (s: GameState) => (s.objects[0] as HabitatObj).animals;

  it('a bought animal gets a name from its habitat list, the purchase time as birth and no parents', () => {
    const [a] = animals(buy(withHabitat()));
    expect(namesFor('zebra', 'f')).toContain(a!.name);
    expect(a).toMatchObject({ bornAt: NOW, motherId: null, fatherId: null });
  });

  it('names are drawn from the saved random state: the same state gives the same name', () => {
    expect(animals(buy(withHabitat()))[0]!.name).toBe(animals(buy(withHabitat()))[0]!.name);
  });

  it('a second animal of the same sex gets a name not yet used', () => {
    const [a, b] = animals(buy(buy(withHabitat())));
    expect(a!.name).not.toBe(b!.name);
  });

  it('renameAnimal trims the name; an empty or too long name is refused', () => {
    const s = buy(withHabitat());
    const id = animals(s)[0]!.id;
    expect(animals(ok(s, { type: 'renameAnimal', habitatId: 1, animalId: id, name: '  Csíkos  ' }))[0]!.name).toBe('Csíkos');
    for (const name of ['   ', 'x'.repeat(MAX_NAME_LENGTH + 1)]) {
      expect(applyCommand(s, { type: 'renameAnimal', habitatId: 1, animalId: id, name }, NOW)).toEqual({ ok: false, error: 'invalidName' });
    }
    expect(applyCommand(s, { type: 'renameAnimal', habitatId: 1, animalId: 999, name: 'Csíkos' }, NOW)).toEqual({ ok: false, error: 'notFound' });
  });
});

describe('moveAnimal', () => {
  const habitat = (id: number, animals: HabitatObj['animals'], filledAt: number): HabitatObj =>
    testHabitat(id, animals, { meters: fullMeters(filledAt) });
  const zebras = (from: number, count: number) => Array.from({ length: count }, (_, i) => testAnimal(from + i, 'zebra', 'f'));
  const zoo = (...objects: HabitatObj[]): GameState => ({ ...fresh(), objects, nextId: 100 });
  const move = (s: GameState, fromHabitatId: number, animalId: number, toHabitatId: number) =>
    applyCommand(s, { type: 'moveAnimal', fromHabitatId, animalId, toHabitatId }, NOW);
  const find = (s: GameState, id: number) => s.objects.find((o) => o.id === id) as HabitatObj;

  it('moves the animal unchanged, for free, into a habitat of the same species', () => {
    const named = { ...testAnimal(11, 'zebra', 'm'), name: 'Jabari', bornAt: 5, motherId: 3, fatherId: 4 };
    const s = zoo(habitat(1, [named, testAnimal(12, 'zebra', 'f')], 100), habitat(2, zebras(21, 1), 200));
    const r = move(s, 1, 11, 2);
    if (!r.ok) throw new Error(r.error);
    expect(find(r.state, 1).animals.map((a) => a.id)).toEqual([12]);
    expect(find(r.state, 2).animals).toEqual([testAnimal(21, 'zebra', 'f'), named]);
    expect(r.state.coins).toBe(s.coins);
  });

  it('a non-empty target averages its meters with the arriving animal, weighted by headcount', () => {
    const hungry = { ...habitat(1, zebras(11, 1), 0), meters: fullMeters(NOW - 10 * DAY) };
    const s = zoo(hungry, habitat(2, zebras(21, 1), NOW));
    const r = move(s, 1, 11, 2);
    if (!r.ok) throw new Error(r.error);
    for (const c of CARE_TYPES) expect(habitatNeeds(find(r.state, 2), NOW)[c]).toBeCloseTo(0.5);
  });

  it('moving conserves headcount times emptiness, so moving back and forth earns no care XP', () => {
    const part = { ...habitat(1, zebras(11, 2), 0), meters: fullMeters(NOW - 10 * DAY) };
    const s = zoo(part, habitat(2, zebras(21, 3), NOW - 60 * 60 * 1000));
    const total = (st: GameState, c: CareType) =>
      [1, 2].reduce((sum, id) => sum + find(st, id).animals.length * habitatNeeds(find(st, id), NOW)[c], 0);
    const r = move(s, 1, 11, 2);
    if (!r.ok) throw new Error(r.error);
    for (const c of CARE_TYPES) expect(total(r.state, c)).toBeCloseTo(total(s, c));
  });

  it('an empty target takes the source meters, not full ones', () => {
    const s = zoo(habitat(1, zebras(11, 1), 100), habitat(2, [], 900));
    const r = move(s, 1, 11, 2);
    if (!r.ok) throw new Error(r.error);
    expect(find(r.state, 2).meters).toEqual(fullMeters(100));
    expect(find(r.state, 1).animals).toEqual([]);
  });

  it('refuses another species, a full target, the same habitat and unknown ids', () => {
    const s = zoo(
      habitat(1, zebras(11, 2), 0),
      habitat(2, [testAnimal(21, 'lion', 'f')], 0),
      habitat(3, zebras(31, 6), 0),
    );
    expect(move(s, 1, 11, 2)).toEqual({ ok: false, error: 'wrongSpecies' });
    expect(move(s, 1, 11, 3)).toEqual({ ok: false, error: 'habitatFull' });
    expect(move(s, 1, 11, 1)).toEqual({ ok: false, error: 'notNeeded' });
    expect(move(s, 1, 999, 2)).toEqual({ ok: false, error: 'notFound' });
    expect(move(s, 1, 11, 999)).toEqual({ ok: false, error: 'notFound' });
    expect(move(s, 999, 11, 2)).toEqual({ ok: false, error: 'notFound' });
  });
});

describe('breeding fields', () => {
  const withHabitat = (): GameState => ok({ ...fresh(), coins: 10_000 }, { type: 'place', kind: 'habitat', defId: 'savanna', x: 0, y: 0 });
  const buy = (s: GameState) => ok(s, { type: 'buyAnimal', habitatId: 1, speciesId: 'zebra', sex: 'f' });
  const habitatOf = (s: GameState) => s.objects[0] as HabitatObj;

  it('a new habitat has no birth scheduled and no pairing; a new game has an empty studbook', () => {
    expect(habitatOf(withHabitat())).toMatchObject({ birthAt: null, pairing: null });
    expect(fresh().studbook).toEqual([]);
  });

  it('a bought animal is adult on arrival, rests nowhere and carries no gene whose texture is missing', () => {
    expect(habitatOf(buy(withHabitat())).animals[0]).toMatchObject({ adultAt: NOW, restUntil: 0, genes: {} });
  });

  it('a sold animal goes to the studbook unchanged', () => {
    const s = buy(withHabitat());
    const animal = habitatOf(s).animals[0]!;
    const sold = ok(s, { type: 'sellAnimal', habitatId: 1, animalId: animal.id });
    expect(sold.studbook).toEqual([animal]);
    expect(habitatOf(sold).animals).toEqual([]);
  });
});

describe('undoSale', () => {
  const rich = (): GameState => ({ ...fresh(), coins: 1_000_000, level: 30 });
  const sold = (state: GameState, cmd: Command, now = NOW): { state: GameState; undo: Command } => {
    const r = applyCommand(state, cmd, now);
    if (!r.ok) throw new Error(r.error);
    const e = r.events.find((x) => x.type === 'sold');
    if (e?.type !== 'sold') throw new Error('no sold event');
    return { state: r.state, undo: { type: 'undoSale', sale: e.sale } };
  };
  const err = (state: GameState, cmd: Command) => {
    const r = applyCommand(state, cmd, NOW);
    return r.ok ? null : r.error;
  };
  const meadow = (x: number): Command => ({ type: 'place', kind: 'habitat', defId: 'meadow', x, y: 0 });

  it('gives back every kind of object exactly as it was, in its old order, for the coins it paid', () => {
    let s = ok(rich(), { type: 'place', kind: 'path', x: 5, y: 5 });
    s = ok(s, meadow(0));
    s = ok(s, { type: 'place', kind: 'centre', defId: BREEDING_CENTRE.id, x: 8, y: 8 });
    s = ok(s, { type: 'place', kind: 'decor', defId: 'bench', x: 5, y: 5 });
    s = ok(s, { type: 'place', kind: 'storage', defId: 'waterTower', x: 11, y: 0 });
    for (const id of [2, 3, 4, 5]) {
      const r = sold(s, { type: 'sell', id });
      expect(ok(r.state, r.undo)).toEqual(s);
    }
    // The bench first, then the path under it; taken back in reverse.
    const bench = sold(s, { type: 'sell', id: 4 });
    const path = sold(bench.state, { type: 'sell', id: 1 });
    expect(ok(ok(path.state, path.undo), bench.undo)).toEqual(s);
  });

  it('brings a littered path back with its trash and schedules the next piece again', () => {
    const s = { ...rich(), objects: [{ ...testPath(3, 4, 4), trash: 2 }], nextId: 4, trashAt: NOW + 5 };
    const r = sold(s, { type: 'sell', id: 3 });
    const back = ok({ ...r.state, trashAt: NOW + 9 }, r.undo);
    expect(back.objects).toEqual(s.objects);
    expect(back.trashAt).toBeNull();
  });

  it('a sold shop pays the income waiting in it, and the undo takes that back too', () => {
    // Next to the entrance tile, so it is connected without a path.
    const shop = (y: number) => ok(rich(), { type: 'place', kind: 'shop', defId: 'feedingStation', x: ENTRANCE.x + 1, y });
    const later = NOW + DAY;
    const s = shop(ENTRANCE.y);
    const def = getShop('feedingStation');
    const obj = s.objects[0]!;
    if (obj.kind !== 'shop') throw new Error('test setup');
    const waiting = pendingShop(obj, true, later, BASE_RULES);
    expect(waiting).toBeGreaterThan(0);
    const r = sold(s, { type: 'sell', id: obj.id }, later);
    expect(r.state.coins).toBe(s.coins + def.resale + waiting);
    // Both commands settle the admissions; without visitors there is nothing to bank.
    expect(ok(r.state, r.undo, later)).toEqual({ ...s, mainBuilding: { ...s.mainBuilding, since: later, settledAt: later } });
    // Off the paths it earned nothing.
    const off = shop(0);
    expect(sold(off, { type: 'sell', id: 1 }, later).state.coins).toBe(off.coins + def.resale);
  });

  it('brings a sold animal back from the studbook with its habitat care bonus, if that would still run', () => {
    const animal = testAnimal(5, 'zebra', 'f');
    const s = { ...rich(), objects: [{ ...testHabitat(1, [animal]), careBonusUntil: NOW + DAY }], nextId: 6 };
    const r = sold(s, { type: 'sellAnimal', habitatId: 1, animalId: 5 });
    expect((r.state.objects[0] as HabitatObj).careBonusUntil).toBe(0);
    expect(ok(r.state, r.undo)).toEqual(s);
    const late = ok(r.state, r.undo, NOW + 2 * DAY);
    expect((late.objects[0] as HabitatObj).careBonusUntil).toBe(0);
    expect(err(s, r.undo)).toBe('notNeeded');
  });

  it('is refused when the place is taken, the coins are spent, or it is back already', () => {
    const s = ok(rich(), meadow(0));
    const r = sold(s, { type: 'sell', id: 1 });
    expect(err(ok(r.state, meadow(1)), r.undo)).toBe('occupied');
    expect(err({ ...r.state, coins: 19 }, r.undo)).toBe('notEnoughCoins');
    expect(err(s, r.undo)).toBe('notNeeded');
  });

  it('keeps the single breeding centre and the shop tile limit', () => {
    const centre = (x: number): Command => ({ type: 'place', kind: 'centre', defId: BREEDING_CENTRE.id, x, y: 0 });
    const c = sold(ok(rich(), centre(0)), { type: 'sell', id: 1 });
    expect(err(ok(c.state, centre(6)), c.undo)).toBe('alreadyBuilt');

    let s: GameState = { ...rich(), level: 2 };
    const small = (x: number): Command => ({ type: 'place', kind: 'shop', defId: 'feedingStation', x, y: 0 });
    const limit = shopTileLimit({ level: 2, areas: [] });
    for (let x = 0; x < limit; x++) s = ok(s, small(x));
    const b = sold(s, { type: 'sell', id: 1 });
    expect(err(ok(b.state, small(limit + 1)), b.undo)).toBe('shopLimit');
  });

  it('gives a shop back to an older zoo that stands over the shop tile limit', () => {
    let s = rich();
    for (let x = 0; x < 4; x++) s = ok(s, { type: 'place', kind: 'shop', defId: 'feedingStation', x, y: 0 });
    s = { ...s, level: 2 };
    expect(shopTileLimit({ level: 2, areas: [] })).toBeLessThan(3);
    const first = sold(s, { type: 'sell', id: 1 });
    const second = sold(first.state, { type: 'sell', id: 2 });
    expect(ok(ok(second.state, second.undo), first.undo)).toEqual(s);
  });

  it('refuses an animal whose habitat is gone, full or taken by another species', () => {
    const animal = testAnimal(5, 'zebra', 'f');
    const s = { ...rich(), objects: [testHabitat(1, [animal])], nextId: 6 };
    const r = sold(s, { type: 'sellAnimal', habitatId: 1, animalId: 5 });
    expect(err(ok(r.state, { type: 'sell', id: 1 }), r.undo)).toBe('notFound');
    let full = r.state;
    for (let i = 0; i < getSpecies(animal.speciesId).maxAdults; i++) full = ok(full, { type: 'buyAnimal', habitatId: 1, speciesId: animal.speciesId, sex: 'f' });
    expect(err(full, r.undo)).toBe('habitatFull');
    const other = ok(r.state, { type: 'buyAnimal', habitatId: 1, speciesId: 'donkey', sex: 'f' });
    expect(err(other, r.undo)).toBe('wrongSpecies');
  });
});

describe('drawBoughtGenes', () => {
  const gene = (id: string, carrierChance: number): GeneDef => ({ id, speciesId: 'zebra', dominant: false, carrierChance, priority: 0, textureReady: true });

  it('gives one copy with the carrier chance and advances the random state', () => {
    const s = fresh();
    const r = drawBoughtGenes(s, [gene('a', 1), gene('b', 0)]);
    expect(r.genes).toEqual({ a: 1, b: 0 });
    expect(r.state.rng).not.toBe(s.rng);
  });
});

describe('startPairing', () => {
  const adult = (id: number, sex: 'm' | 'f') => testAnimal(id, 'zebra', sex);
  const zoo = (animals: HabitatObj['animals'], coins = 10_000): GameState => ({ ...fresh(), coins, objects: [testHabitat(1, animals)], nextId: 100, studbook: [SOLD_CUB] });
  const pair = (s: GameState, maleId = 1, femaleId = 2) => applyCommand(s, { type: 'startPairing', habitatId: 1, maleId, femaleId }, NOW);
  const fee = Math.round(getSpecies('zebra').cost * BREEDING.pairFeeRate);

  it('takes the fee and starts a pairing that ends after the rarity pairing time', () => {
    const s = zoo([adult(1, 'm'), adult(2, 'f')]);
    const r = pair(s);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.coins).toBe(s.coins - fee);
    expect((r.state.objects[0] as HabitatObj).pairing).toEqual({ maleId: 1, femaleId: 2, endsAt: NOW + BREEDING.pairMs[0] });
  });

  it('the first pairing of a zoo without a cub is short; one started beside it is not', () => {
    const pairOf = (id: number) => [adult(id, 'm'), adult(id + 1, 'f')];
    const s = { ...zoo([]), objects: [testHabitat(1, pairOf(1)), testHabitat(2, pairOf(3))], studbook: [] };
    const first = ok(s, { type: 'startPairing', habitatId: 1, maleId: 1, femaleId: 2 });
    const second = ok(first, { type: 'startPairing', habitatId: 2, maleId: 3, femaleId: 4 });
    expect(second.objects.map((o) => o.kind === 'habitat' && o.pairing?.endsAt)).toEqual([NOW + FIRST_PAIRING_MS, NOW + BREEDING.pairMs[0]]);
  });

  it('refuses unknown ids, wrong sexes, cubs, busy or resting animals, a full habitat and too few coins', () => {
    const cub = { ...adult(2, 'f'), adultAt: NOW + 1 };
    const resting = { ...adult(2, 'f'), restUntil: NOW + 1 };
    expect(pair(zoo([adult(1, 'm'), adult(2, 'f')]), 1, 9)).toEqual({ ok: false, error: 'notFound' });
    expect(pair(zoo([adult(1, 'm'), adult(2, 'f')]), 2, 1)).toEqual({ ok: false, error: 'wrongSex' });
    expect(pair(zoo([adult(1, 'm'), cub]))).toEqual({ ok: false, error: 'notAdult' });
    expect(pair(zoo([adult(1, 'm'), resting]))).toEqual({ ok: false, error: 'busy' });
    const six = [adult(1, 'm'), adult(2, 'f'), adult(3, 'f'), adult(4, 'f'), adult(5, 'f'), adult(6, 'f')];
    expect(pair(zoo(six))).toEqual({ ok: false, error: 'habitatFull' });
    expect(pair(zoo([adult(1, 'm'), adult(2, 'f')], fee - 1))).toEqual({ ok: false, error: 'notEnoughCoins' });
    const running = ok(zoo([adult(1, 'm'), adult(2, 'f'), adult(3, 'm'), adult(4, 'f')]), { type: 'startPairing', habitatId: 1, maleId: 1, femaleId: 2 });
    expect(pair(running, 3, 4)).toEqual({ ok: false, error: 'busy' });
  });

  it('a paired animal cannot be sold or moved, and the pairing holds a place against buying', () => {
    const five = [adult(1, 'm'), adult(2, 'f'), adult(3, 'f'), adult(4, 'f'), adult(5, 'f')];
    const s = { ...zoo(five), objects: [testHabitat(1, five), testHabitat(2, [])] };
    const r = ok(s, { type: 'startPairing', habitatId: 1, maleId: 1, femaleId: 2 });
    expect(applyCommand(r, { type: 'sellAnimal', habitatId: 1, animalId: 1 }, NOW)).toEqual({ ok: false, error: 'busy' });
    expect(applyCommand(r, { type: 'moveAnimal', fromHabitatId: 1, animalId: 2, toHabitatId: 2 }, NOW)).toEqual({ ok: false, error: 'busy' });
    expect(applyCommand(r, { type: 'buyAnimal', habitatId: 1, speciesId: 'zebra', sex: 'f' }, NOW)).toEqual({ ok: false, error: 'habitatFull' });
    expect(applyCommand(r, { type: 'moveAnimal', fromHabitatId: 1, animalId: 3, toHabitatId: 2 }, NOW).ok).toBe(true);
  });
});

describe('pairing close kin', () => {
  it('refuses a pair whose kinship leaves no chance of a cub, so no fee is taken for nothing', () => {
    // Three generations of full-sibling mating: 7 and 8 have kinship 0.5, so the chance factor is 0.
    const born = (id: number, sex: 'm' | 'f', bornAt: number, motherId: number | null, fatherId: number | null) => ({
      ...testAnimal(id, 'zebra', sex),
      bornAt,
      adultAt: bornAt,
      motherId,
      fatherId,
    });
    const s: GameState = {
      ...fresh(),
      coins: 10_000,
      objects: [testHabitat(1, [born(7, 'm', 30, 6, 5), born(8, 'f', 30, 6, 5)])],
      studbook: [born(1, 'm', 0, null, null), born(2, 'f', 0, null, null), born(3, 'm', 10, 2, 1), born(4, 'f', 10, 2, 1), born(5, 'm', 20, 4, 3), born(6, 'f', 20, 4, 3)],
    };
    expect(applyCommand(s, { type: 'startPairing', habitatId: 1, maleId: 7, femaleId: 8 }, NOW)).toEqual({ ok: false, error: 'tooRelated' });
  });
});

describe('breeding centre', () => {
  const at = (level: number, coins = 1_000_000): GameState => ({ ...fresh(), level, coins });
  const build = (s: GameState, x = 0) => applyCommand(s, { type: 'place', kind: 'centre', defId: 'breedingCentre', x, y: 0 }, NOW);
  const built = (level = 30) => {
    const r = build(at(level));
    if (!r.ok) throw new Error(r.error);
    return r.state;
  };
  const centre = (s: GameState) => s.objects.find((o) => o.kind === 'centre') as CentreObj;

  it('opens at level 13 with one free nursery place and costs the centre price', () => {
    expect(build(at(12))).toEqual({ ok: false, error: 'locked', level: 13 });
    const s = built(13);
    expect(centre(s).slots).toEqual([{ kind: 'nursery', job: null }]);
    expect(s.coins).toBe(1_000_000 - BREEDING_CENTRE.cost);
  });

  it('a zoo has one centre', () => {
    expect(build(built(), 5)).toEqual({ ok: false, error: 'alreadyBuilt' });
  });

  it('buys the next place of the asked kind from its level, until all of that kind are bought', () => {
    let s = built(13);
    const buy = (kind: 'nursery' | 'geneTest') => applyCommand(s, { type: 'buyCentreSlot', centreId: centre(s).id, kind }, NOW);
    expect(buy('nursery')).toEqual({ ok: false, error: 'locked', level: 14 });
    s = { ...s, level: 14 };
    const r = buy('nursery');
    if (!r.ok) throw new Error(r.error);
    expect(centre(r.state).slots.map((x) => x.kind)).toEqual(['nursery', 'nursery']);
    expect(r.state.coins).toBe(s.coins - 2000);
    s = { ...s, level: 30 };
    for (let n = 1; n < CENTRE_SLOTS.filter((x) => x.kind === 'nursery').length; n++) s = ok(s, { type: 'buyCentreSlot', centreId: centre(s).id, kind: 'nursery' });
    expect(buy('nursery')).toEqual({ ok: false, error: 'notNeeded' });
    expect(applyCommand({ ...s, coins: 0 }, { type: 'buyCentreSlot', centreId: 999, kind: 'nursery' }, NOW)).toEqual({ ok: false, error: 'notFound' });
  });

  it('sells the gene test place from level 13 without waiting for the nurseries, once', () => {
    let s = built(13);
    s = ok(s, { type: 'buyCentreSlot', centreId: centre(s).id, kind: 'geneTest' });
    expect(centre(s).slots.map((x) => x.kind)).toEqual(['nursery', 'geneTest']);
    expect(applyCommand(s, { type: 'buyCentreSlot', centreId: centre(s).id, kind: 'geneTest' }, NOW)).toEqual({ ok: false, error: 'notNeeded' });
    s = ok({ ...s, level: 14 }, { type: 'buyCentreSlot', centreId: centre(s).id, kind: 'nursery' });
    expect(centre(s).slots.map((x) => x.kind)).toEqual(['nursery', 'geneTest', 'nursery']);
  });

  it('sells for its resale unless an animal is in one of its places', () => {
    const s = built();
    const id = centre(s).id;
    expect(applyCommand(s, { type: 'sell', id }, NOW)).toMatchObject({ ok: true, state: { coins: s.coins + BREEDING_CENTRE.resale } });
    const busy = { ...s, objects: s.objects.map((o) => (o.kind === 'centre' ? { ...o, slots: [{ kind: 'nursery' as const, job: { habitatId: 1, animalId: 2, endsAt: NOW + 1 } }] } : o)) };
    expect(applyCommand(busy, { type: 'sell', id }, NOW)).toEqual({ ok: false, error: 'centreBusy' });
  });

  it('moves like any other building', () => {
    const s = built();
    const r = applyCommand(s, { type: 'move', id: centre(s).id, x: 4, y: 4 }, NOW);
    if (!r.ok) throw new Error(r.error);
    expect(centre(r.state)).toMatchObject({ x: 4, y: 4 });
  });
});

describe('nursery and gene test', () => {
  const centreWith = (...kinds: ('nursery' | 'geneTest')[]): CentreObj => ({
    id: 50,
    kind: 'centre',
    x: 10,
    y: 10,
    defId: 'breedingCentre',
    slots: kinds.map((kind) => ({ kind, job: null })),
  });
  const cub = { ...testAnimal(3, 'zebra', 'f'), bornAt: NOW, adultAt: NOW + BREEDING.growMs[0] };
  const zoo = (centre: CentreObj | null, coins = 10_000): GameState => ({
    ...fresh(),
    coins,
    objects: [testHabitat(1, [testAnimal(1, 'zebra', 'm'), testAnimal(2, 'zebra', 'f'), cub]), testHabitat(2, []), ...(centre ? [centre] : [])],
    nextId: 100,
  });
  const nursery = (s: GameState, animalId = 3) => applyCommand(s, { type: 'startNursery', habitatId: 1, animalId }, NOW);
  const geneTest = (s: GameState, animalId = 1) => applyCommand(s, { type: 'startGeneTest', habitatId: 1, animalId }, NOW);
  const zebra = getSpecies('zebra');

  it('the nursery grows the cub up by the rarity nursery time, takes the fee and keeps the cub in its habitat', () => {
    const s = zoo(centreWith('nursery'));
    const r = nursery(s);
    if (!r.ok) throw new Error(r.error);
    const grown = (r.state.objects[0] as HabitatObj).animals.find((a) => a.id === 3)!;
    expect(grown.adultAt).toBe(NOW + BREEDING.nurseryMs[0]);
    expect(r.state.coins).toBe(s.coins - Math.round(zebra.cost * BREEDING.nurseryFeeRate));
    const centre = r.state.objects.find((o) => o.kind === 'centre') as CentreObj;
    expect(centre.slots[0]!.job).toEqual({ habitatId: 1, animalId: 3, endsAt: NOW + BREEDING.nurseryMs[0] });
  });

  it('refuses an adult, a zoo without a centre, a full centre, a cub already there and too few coins', () => {
    expect(nursery(zoo(centreWith('nursery')), 1)).toEqual({ ok: false, error: 'notNeeded' });
    expect(nursery(zoo(null))).toEqual({ ok: false, error: 'noCentre' });
    expect(nursery(zoo(centreWith('geneTest')))).toEqual({ ok: false, error: 'centreFull' });
    const once = ok(zoo(centreWith('nursery', 'nursery')), { type: 'startNursery', habitatId: 1, animalId: 3 });
    expect(nursery(once)).toEqual({ ok: false, error: 'inCentre' });
    expect(nursery(zoo(centreWith('nursery'), 0))).toEqual({ ok: false, error: 'notEnoughCoins' });
    expect(nursery(zoo(centreWith('nursery')), 99)).toEqual({ ok: false, error: 'notFound' });
  });

  it('an animal in the centre cannot be sold or moved', () => {
    const s = ok(zoo(centreWith('nursery', 'geneTest')), { type: 'startNursery', habitatId: 1, animalId: 3 });
    const t = ok(s, { type: 'startGeneTest', habitatId: 1, animalId: 1 });
    for (const animalId of [3, 1]) {
      expect(applyCommand(t, { type: 'sellAnimal', habitatId: 1, animalId }, NOW)).toEqual({ ok: false, error: 'inCentre' });
      expect(applyCommand(t, { type: 'moveAnimal', fromHabitatId: 1, animalId, toHabitatId: 2 }, NOW)).toEqual({ ok: false, error: 'inCentre' });
    }
  });

  it('a gene test takes the fee and refuses an animal already tested or on test', () => {
    const s = zoo(centreWith('geneTest', 'geneTest'));
    const r = geneTest(s);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.coins).toBe(s.coins - Math.round(zebra.cost * BREEDING.geneTestFeeRate));
    expect(geneTest(r.state)).toEqual({ ok: false, error: 'inCentre' });
    const tested = { ...s, objects: s.objects.map((o) => (o.kind === 'habitat' && o.id === 1 ? { ...o, animals: o.animals.map((a) => ({ ...a, geneTested: true })) } : o)) };
    expect(geneTest(tested)).toEqual({ ok: false, error: 'notNeeded' });
    expect(geneTest(zoo(centreWith('nursery')))).toEqual({ ok: false, error: 'noTestPlace' });
  });
});

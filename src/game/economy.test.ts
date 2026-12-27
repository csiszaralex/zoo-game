import { describe, expect, it } from 'vitest';
import { BASE_RULES, SHOP_ACCRUAL_CAP_MS, SHOP_TILES_MAX, TICKET_PRICE, VISITORS_PER_ATTRACTIVENESS, getShop, getSpecies, getStock, mainBuildingCapMs } from '../data';
import { applyCommand } from './commands';
import { attractiveness, attractivenessOf, pathBonusTiles, pendingMainBuilding, pendingShop, shopTileLimit, shopTilesUsed, stockCost, visitorsPerHour } from './economy';
import { createNewGame } from './newGame';
import { testAnimal, testHabitat, testPath } from './testAnimal';
import type { DecorObj, GameState, HabitatObj, PlacedObject, ShopObj } from './types';

const T0 = 1_000_000;
const HOUR = 3600_000;
const DAY = 24 * HOUR;
const STATION_PERIOD = getShop('feedingStation').periodMs;
const STATION_EARN = getShop('feedingStation').earn;

const meters = {
  feed: { lastFilledAt: T0 },
  water: { lastFilledAt: T0 },
  groom: { lastFilledAt: T0 },
  cuddle: { lastFilledAt: T0 },
};

function zoo(objects: PlacedObject[], level = 1): GameState {
  return { ...createNewGame(T0, 'p1', 1), level, objects, nextId: 100 };
}

/** The attractiveness of two adult zebras (the meadow's own comes on top). */
const ZEBRAS = 2 * getSpecies('zebra').attractiveness;
const meadowWithZebras = (x: number, y: number): PlacedObject =>
  testHabitat(1, [testAnimal(2, 'zebra', 'f'), testAnimal(3, 'zebra', 'm')], { x, y, defId: 'meadow', meters });

// Entrance is at (7,14); a path on (7,13) is reachable, and a 2x2 habitat at (7,11) touches it.
const entrancePath: PlacedObject = testPath(10, 7, 13);
const station = (lastCollectedAt: number, x = 8, y = 13): ShopObj => ({
  id: 20,
  kind: 'shop',
  x,
  y,
  defId: 'feedingStation',
  lastCollectedAt,
});

/** The tiles along the sides of a 2x2 footprint at (x, y): two on each side, eight in all. */
const ring2x2 = (x: number, y: number): [number, number][] => [
  [x, y - 1], [x + 1, y - 1], [x, y + 2], [x + 1, y + 2],
  [x - 1, y], [x - 1, y + 1], [x + 2, y], [x + 2, y + 1],
];

describe('repeated species', () => {
  // Zebra habitats along the entrance path row (y 13, x 1..13): 2x2 habitats at y 11 touch it.
  const row = (x: number) => testPath(100 + x, x, 13);
  const paths = Array.from({ length: 13 }, (_, i) => row(i + 1));
  const zebras = (id: number, x: number, species = 'zebra'): HabitatObj =>
    testHabitat(id, [testAnimal(id * 10, species, 'f'), testAnimal(id * 10 + 1, species, 'm')], { x, y: 11, defId: 'savanna', meters });
  const repeatOf = (s: GameState, id: number) => attractivenessOf(s, s.objects.find((o) => o.id === id) as HabitatObj, T0).repeat;

  it('the second habitat of a species gets 80%, the third 64%', () => {
    const s = zoo([...paths, zebras(1, 1), zebras(2, 4), zebras(3, 7)]);
    expect(repeatOf(s, 1)).toBe(1);
    expect(repeatOf(s, 2)).toBeCloseTo(0.8);
    expect(repeatOf(s, 3)).toBeCloseTo(0.64);
    const parts = attractivenessOf(s, s.objects.find((o) => o.id === 3) as HabitatObj, T0);
    expect(parts.total).toBeCloseTo((parts.own + parts.animals) * 0.64 * parts.home);
  });

  it('an unconnected habitat does not count in the order', () => {
    const s = zoo([...paths, zebras(1, 1), testHabitat(2, [testAnimal(20, 'zebra', 'f')], { x: 1, y: 2, defId: 'savanna', meters }), zebras(3, 7)]);
    expect([repeatOf(s, 1), repeatOf(s, 2), repeatOf(s, 3)]).toEqual([1, 1, 0.8]);
  });

  it('selling the first habitat gives the next one its full attractiveness back', () => {
    const s = zoo([...paths, zebras(1, 1), zebras(2, 4)]);
    expect(repeatOf(s, 2)).toBe(0.8);
    expect(repeatOf({ ...s, objects: s.objects.filter((o) => o.id !== 1) }, 2)).toBe(1);
  });

  it('different species do not affect each other', () => {
    const s = zoo([...paths, zebras(1, 1), zebras(2, 4, 'donkey')]);
    expect([repeatOf(s, 1), repeatOf(s, 2)]).toEqual([1, 1]);
  });
});

describe('repeated decorations', () => {
  const row = Array.from({ length: 15 }, (_, x) => testPath(100 + x, x, 13));
  const decor = (id: number, x: number, defId = 'fountain', y = 12): DecorObj => ({ id, kind: 'decor', x, y, defId, fill: 0 });
  const totals = (objects: DecorObj[]) => {
    const s = zoo([...row, ...objects]);
    return objects.map((o) => attractivenessOf(s, o, T0).total);
  };

  it('each further one nearby gives 80% of the one before, but never less than half', () => {
    const all = totals([decor(1, 5), decor(2, 6), decor(3, 7), decor(4, 8), decor(5, 5, 'fountain', 14), decor(6, 6, 'fountain', 14)]);
    [20, 16, 12.8, 10.24, 10, 10].forEach((want, i) => expect(all[i]).toBeCloseTo(want));
  });

  it('counts in full again four tiles away, measured from the edges of a large one', () => {
    expect(totals([decor(1, 2), decor(2, 5)])).toEqual([20, 16]);
    expect(totals([decor(1, 2), decor(2, 6)])).toEqual([20, 20]);
    expect(totals([decor(1, 2, 'treeGroup', 11), decor(2, 6, 'treeGroup', 11)])).toEqual([25, 20]);
    expect(totals([decor(1, 2, 'treeGroup', 11), decor(2, 7, 'treeGroup', 11)])).toEqual([25, 25]);
  });

  it('other kinds and unconnected ones do not count', () => {
    expect(totals([decor(1, 5), decor(2, 6, 'bush'), decor(3, 7)])).toEqual([20, 2, 16]);
    expect(totals([decor(1, 5, 'fountain', 10), decor(2, 5)])).toEqual([20, 20]);
  });
});

describe('path neighbour bonus', () => {
  const habitat = meadowWithZebras(5, 5) as HabitatObj;

  it('a habitat ringed by stone gets 8 x 3%', () => {
    const s = zoo([habitat, ...ring2x2(5, 5).map(([x, y], i) => testPath(50 + i, x, y, 'stone'))]);
    expect(pathBonusTiles(s, habitat)).toBe(8);
    expect(attractivenessOf(s, habitat, T0).bonusPct).toBeCloseTo(0.24);
  });

  it('bonus tiles stack per tile, not per type', () => {
    const s = zoo([habitat, testPath(50, 5, 4, 'stone'), testPath(51, 6, 4, 'stone'), testPath(52, 4, 5, 'fancy')]);
    expect(attractivenessOf(s, habitat, T0).bonusPct).toBeCloseTo(0.09);
  });

  it('dirt and gravel give no bonus', () => {
    const s = zoo([habitat, testPath(50, 5, 4, 'dirt'), testPath(51, 6, 4, 'gravel')]);
    expect(pathBonusTiles(s, habitat)).toBe(0);
    expect(attractivenessOf(s, habitat, T0).bonusPct).toBe(0);
  });

  it("a bench's own tile does not count", () => {
    const bench: DecorObj = { id: 40, kind: 'decor', x: 3, y: 3, defId: 'bench', fill: 0 };
    const s = zoo([bench, testPath(50, 3, 3, 'stone'), testPath(51, 2, 3, 'stone'), testPath(52, 4, 3, 'stone')]);
    expect(pathBonusTiles(s, bench)).toBe(2);
    expect(attractivenessOf(s, bench, T0).bonusPct).toBeCloseTo(0.06);
  });

  it('the total attractiveness includes the bonus', () => {
    // The habitat touches the entrance path at (7,13) from (7,11); a stone tile at (6,11) beside it adds 3%.
    const s = zoo([meadowWithZebras(7, 11), entrancePath, testPath(11, 6, 11, 'stone')]);
    const parts = attractivenessOf(s, s.objects[0] as HabitatObj, T0);
    expect(parts).toMatchObject({ own: 10, animals: ZEBRAS, bonusPct: 0.03 });
    expect(parts.total).toBeCloseTo((10 + ZEBRAS) * 1.03);
    expect(attractiveness(s, T0)).toBeCloseTo((10 + ZEBRAS) * 1.03);
  });
});

describe('attractiveness', () => {
  it('unconnected habitat adds no attractiveness; connecting it with a path adds it', () => {
    const unconnected = zoo([meadowWithZebras(7, 11)]);
    expect(attractiveness(unconnected, T0)).toBe(0);
    expect(visitorsPerHour(unconnected, T0)).toBe(0);
    const connected = zoo([meadowWithZebras(7, 11), entrancePath]);
    expect(attractiveness(connected, T0)).toBe(10 + ZEBRAS);
    expect(visitorsPerHour(connected, T0)).toBe((10 + ZEBRAS) * VISITORS_PER_ATTRACTIVENESS);
  });

  it('connected decorations count, shops and paths add nothing', () => {
    const s = zoo([entrancePath, station(T0), { id: 30, kind: 'decor', x: 6, y: 13, defId: 'bush', fill: 0 }]);
    expect(attractiveness(s, T0)).toBe(2);
  });

  it('starter zoo earns roughly one feeding station per hour', () => {
    const s = zoo([meadowWithZebras(7, 11), entrancePath]);
    // About one feeding station's earnings (100 coins an hour); the zebras' attractiveness is worked out now.
    const perHour = visitorsPerHour(s, T0) * TICKET_PRICE;
    expect(perHour).toBeGreaterThan(80);
    expect(perHour).toBeLessThan(125);
  });
});

describe('pendingShop', () => {
  it('shop pays earn per full period and keeps the partial cycle after collecting', () => {
    const now = T0 + 2.5 * STATION_PERIOD;
    const s = zoo([entrancePath, station(T0)]);
    expect(pendingShop(station(T0), true, now, BASE_RULES)).toBe(2 * STATION_EARN);
    const r = applyCommand(s, { type: 'collect', target: 20 }, now);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.coins).toBe(s.coins + 2 * STATION_EARN);
    expect(r.events).toEqual([{ type: 'collected', target: 20, coins: 2 * STATION_EARN }]);
    const after = r.state.objects.find((o) => o.id === 20) as ShopObj;
    expect(after.lastCollectedAt).toBe(T0 + 2 * STATION_PERIOD);
    expect(pendingShop(after, true, now + 0.5 * STATION_PERIOD, BASE_RULES)).toBe(STATION_EARN);
  });

  it('shop accrual stops at 12 hours', () => {
    const expected = Math.floor(SHOP_ACCRUAL_CAP_MS / STATION_PERIOD) * STATION_EARN;
    expect(pendingShop(station(T0), true, T0 + 30 * DAY, BASE_RULES)).toBe(expected);
    const s = zoo([entrancePath, station(T0)]);
    const now = T0 + 30 * DAY;
    const r = applyCommand(s, { type: 'collect', target: 20 }, now);
    if (!r.ok) throw new Error(r.error);
    expect((r.state.objects.find((o) => o.id === 20) as ShopObj).lastCollectedAt).toBe(now);
  });

  it('unconnected shop has 0 pending and cannot be collected, saying it is not connected', () => {
    expect(pendingShop(station(T0), false, T0 + DAY, BASE_RULES)).toBe(0);
    const s = zoo([station(T0, 0, 0)]);
    expect(applyCommand(s, { type: 'collect', target: 20 }, T0 + DAY)).toEqual({ ok: false, error: 'notConnected' });
  });
});

describe('pendingMainBuilding', () => {
  it('main building accrual stops at mainBuildingCapMs(level) after 30 days', () => {
    const s = zoo([meadowWithZebras(7, 11), entrancePath], 3);
    const cap = mainBuildingCapMs(3);
    expect(cap).toBeLessThanOrEqual(SHOP_ACCRUAL_CAP_MS);
    expect(mainBuildingCapMs(100)).toBe(SHOP_ACCRUAL_CAP_MS);
    expect(pendingMainBuilding(s, T0 + 30 * DAY)).toBe(Math.floor((visitorsPerHour(s, T0) * TICKET_PRICE * cap) / HOUR));
    expect(mainBuildingCapMs(4)).toBeGreaterThan(mainBuildingCapMs(3));
  });

  it('collecting the main building pays the floored amount and resets the clock', () => {
    const s = zoo([meadowWithZebras(7, 11), entrancePath]);
    const now = T0 + HOUR / 3;
    const r = applyCommand(s, { type: 'collect', target: 'main' }, now);
    if (!r.ok) throw new Error(r.error);
    const gain = Math.floor((visitorsPerHour(s, T0) * TICKET_PRICE) / 3);
    expect(r.state.coins).toBe(s.coins + gain);
    expect(r.state.mainBuilding.lastCollectedAt).toBe(now);
    expect(r.events).toEqual([{ type: 'collected', target: 'main', coins: gain }]);
  });
});

describe('clock moved backwards', () => {
  it('clock moved backwards yields 0 pending, never negative', () => {
    const s = zoo([meadowWithZebras(7, 11), entrancePath, station(T0)]);
    const past = T0 - HOUR;
    expect(pendingShop(station(T0), true, past, BASE_RULES)).toBe(0);
    expect(pendingMainBuilding(s, past)).toBe(0);
    expect(applyCommand(s, { type: 'collect', target: 'main' }, past)).toEqual({ ok: false, error: 'nothingToCollect' });
    expect(applyCommand(s, { type: 'collect', target: 20 }, past)).toEqual({ ok: false, error: 'nothingToCollect' });
  });
});

describe('collect errors', () => {
  it('collect with nothing pending fails with nothingToCollect', () => {
    const s = zoo([entrancePath, station(T0)]);
    expect(applyCommand(s, { type: 'collect', target: 20 }, T0)).toEqual({ ok: false, error: 'nothingToCollect' });
    expect(applyCommand(s, { type: 'collect', target: 'main' }, T0)).toEqual({ ok: false, error: 'nothingToCollect' });
  });

  it('collect on a missing object or a non-shop fails with notFound', () => {
    const s = zoo([entrancePath, station(T0)]);
    expect(applyCommand(s, { type: 'collect', target: 999 }, T0 + DAY)).toEqual({ ok: false, error: 'notFound' });
    expect(applyCommand(s, { type: 'collect', target: 10 }, T0 + DAY)).toEqual({ ok: false, error: 'notFound' });
  });
});

describe('stockCost', () => {
  it.each([
    ['water', 10, 10],
    ['water', 50, 45],
    ['water', 200, 150],
    ['grass', 10, 30],
    ['grass', 50, 135],
    ['grass', 200, 450],
    ['meat', 10, 60],
    ['meat', 50, 270],
    ['meat', 200, 900],
    // Between the packs the largest pack reached sets the discount.
    ['water', 1, 1],
    ['grass', 49, 147],
    ['grass', 51, 138],
    ['grass', 199, 537],
    ['grass', 201, 452],
  ] as const)('%s x %i costs %i', (item, amount, coins) => {
    expect(stockCost(item, amount)).toBe(coins);
  });

  it('is the discounted price buyStock charges', () => {
    expect(stockCost('grass', 10)).toBe(getStock('grass').price * 10);
    const s = { ...createNewGame(T0, 'p', 1), coins: 1000 };
    const r = applyCommand(s, { type: 'buyStock', item: 'water', amount: 50 }, T0);
    expect(r.ok && s.coins - r.state.coins).toBe(stockCost('water', 50));
  });
});

describe('shop tile limit', () => {
  it('grows with the level up to SHOP_TILES_MAX', () => {
    expect(shopTileLimit({ level: 2, areas: [] })).toBe(2);
    expect(shopTileLimit({ level: 12, areas: [] })).toBe(6);
    expect(shopTileLimit({ level: 36, areas: [] })).toBe(SHOP_TILES_MAX);
    expect(shopTileLimit({ level: 60, areas: [] })).toBe(SHOP_TILES_MAX);
    expect(SHOP_TILES_MAX).toBe(14);
  });

  it('counts the tiles the shops cover: a 2x2 shop counts 4', () => {
    const restaurant: ShopObj = { ...station(T0, 0, 0), id: 21, defId: 'restaurant' };
    expect(shopTilesUsed(zoo([entrancePath, station(T0), restaurant]))).toBe(5);
    expect(shopTilesUsed(zoo([entrancePath]))).toBe(0);
  });
});

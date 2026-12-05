import { describe, expect, it } from 'vitest';
import { SHOP_ACCRUAL_CAP_MS, TICKET_PRICE, VISITORS_PER_ATTRACTIVENESS, getShop, getStock, mainBuildingCapMs } from '../data';
import { applyCommand } from './commands';
import { attractiveness, pendingMainBuilding, pendingShop, stockCost, visitorsPerHour } from './economy';
import { createNewGame } from './newGame';
import { testAnimal } from './testAnimal';
import type { GameState, PlacedObject, ShopObj } from './types';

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

const meadowWithZebras = (x: number, y: number): PlacedObject => ({
  id: 1,
  kind: 'habitat',
  x,
  y,
  defId: 'meadow',
  animals: [
    testAnimal(2, 'zebra', 'f'),
    testAnimal(3, 'zebra', 'm'),
  ],
  meters,
});

// Entrance is at (7,14); a path on (7,13) is reachable, and a 2x2 habitat at (7,11) touches it.
const entrancePath: PlacedObject = { id: 10, kind: 'path', x: 7, y: 13 };
const station = (lastCollectedAt: number, x = 8, y = 13): ShopObj => ({
  id: 20,
  kind: 'shop',
  x,
  y,
  defId: 'feedingStation',
  lastCollectedAt,
});

describe('attractiveness', () => {
  it('unconnected habitat adds no attractiveness; connecting it with a path adds it', () => {
    const unconnected = zoo([meadowWithZebras(7, 11)]);
    expect(attractiveness(unconnected)).toBe(0);
    expect(visitorsPerHour(unconnected)).toBe(0);
    const connected = zoo([meadowWithZebras(7, 11), entrancePath]);
    expect(attractiveness(connected)).toBe(10 + 5 + 5);
    expect(visitorsPerHour(connected)).toBe(20 * VISITORS_PER_ATTRACTIVENESS);
  });

  it('connected decorations count, shops and paths add nothing', () => {
    const s = zoo([entrancePath, station(T0), { id: 30, kind: 'decor', x: 6, y: 13, defId: 'bush' }]);
    expect(attractiveness(s)).toBe(2);
  });

  it('starter zoo earns roughly one feeding station per hour', () => {
    const s = zoo([meadowWithZebras(7, 11), entrancePath]);
    expect(visitorsPerHour(s) * TICKET_PRICE).toBe(100);
  });
});

describe('pendingShop', () => {
  it('shop pays earn per full period and keeps the partial cycle after collecting', () => {
    const now = T0 + 2.5 * STATION_PERIOD;
    const s = zoo([entrancePath, station(T0)]);
    expect(pendingShop(station(T0), true, now)).toBe(2 * STATION_EARN);
    const r = applyCommand(s, { type: 'collect', target: 20 }, now);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.coins).toBe(s.coins + 2 * STATION_EARN);
    expect(r.events).toEqual([{ type: 'collected', target: 20, coins: 2 * STATION_EARN }]);
    const after = r.state.objects.find((o) => o.id === 20) as ShopObj;
    expect(after.lastCollectedAt).toBe(T0 + 2 * STATION_PERIOD);
    expect(pendingShop(after, true, now + 0.5 * STATION_PERIOD)).toBe(STATION_EARN);
  });

  it('shop accrual stops at 12 hours', () => {
    const expected = Math.floor(SHOP_ACCRUAL_CAP_MS / STATION_PERIOD) * STATION_EARN;
    expect(pendingShop(station(T0), true, T0 + 30 * DAY)).toBe(expected);
    const s = zoo([entrancePath, station(T0)]);
    const now = T0 + 30 * DAY;
    const r = applyCommand(s, { type: 'collect', target: 20 }, now);
    if (!r.ok) throw new Error(r.error);
    expect((r.state.objects.find((o) => o.id === 20) as ShopObj).lastCollectedAt).toBe(now);
  });

  it('unconnected shop has 0 pending and cannot be collected', () => {
    expect(pendingShop(station(T0), false, T0 + DAY)).toBe(0);
    const s = zoo([station(T0, 0, 0)]);
    expect(applyCommand(s, { type: 'collect', target: 20 }, T0 + DAY)).toEqual({ ok: false, error: 'nothingToCollect' });
  });
});

describe('pendingMainBuilding', () => {
  it('main building accrual stops at mainBuildingCapMs(level) after 30 days', () => {
    const s = zoo([meadowWithZebras(7, 11), entrancePath], 3);
    const cap = mainBuildingCapMs(3);
    expect(cap).toBeLessThanOrEqual(SHOP_ACCRUAL_CAP_MS);
    expect(mainBuildingCapMs(100)).toBe(SHOP_ACCRUAL_CAP_MS);
    expect(pendingMainBuilding(s, T0 + 30 * DAY)).toBe(Math.floor((visitorsPerHour(s) * TICKET_PRICE * cap) / HOUR));
    expect(mainBuildingCapMs(4)).toBeGreaterThan(mainBuildingCapMs(3));
  });

  it('collecting the main building pays the floored amount and resets the clock', () => {
    const s = zoo([meadowWithZebras(7, 11), entrancePath]);
    const now = T0 + HOUR / 3;
    const r = applyCommand(s, { type: 'collect', target: 'main' }, now);
    if (!r.ok) throw new Error(r.error);
    const gain = Math.floor(100 / 3);
    expect(gain).toBe(33);
    expect(r.state.coins).toBe(s.coins + gain);
    expect(r.state.mainBuilding.lastCollectedAt).toBe(now);
    expect(r.events).toEqual([{ type: 'collected', target: 'main', coins: gain }]);
  });
});

describe('clock moved backwards', () => {
  it('clock moved backwards yields 0 pending, never negative', () => {
    const s = zoo([meadowWithZebras(7, 11), entrancePath, station(T0)]);
    const past = T0 - HOUR;
    expect(pendingShop(station(T0), true, past)).toBe(0);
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
  it('is the unit price times the amount, as buyStock charges it', () => {
    expect(stockCost('grass', 10)).toBe(getStock('grass').price * 10);
    const s = { ...createNewGame(T0, 'p', 1), coins: 1000 };
    const r = applyCommand(s, { type: 'buyStock', item: 'water', amount: 50 }, T0);
    expect(r.ok && s.coins - r.state.coins).toBe(stockCost('water', 50));
  });
});

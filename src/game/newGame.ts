import { ALL_STOCK, START_COINS, START_PREMIUM, type StockItem } from '../data';
import { dayOf } from './day';
import { newGoals } from './goals';
import { SAVE_VERSION } from './saveVersion';
import type { GameState } from './types';

export function createNewGame(now: number, playerId: string, seed: number): GameState {
  const stock = Object.fromEntries(ALL_STOCK.map((s) => [s.id, 0])) as Record<StockItem, number>;
  return {
    version: SAVE_VERSION,
    playerId,
    createdAt: now,
    playedAt: now,
    seed,
    rng: seed >>> 0,
    coins: START_COINS,
    premium: START_PREMIUM,
    xp: 0,
    level: 1,
    stock,
    mainBuilding: { lastCollectedAt: now, since: now, settledAt: now, banked: 0 },
    areas: [],
    traits: [],
    objects: [],
    nextId: 1,
    studbook: [],
    trashAt: null,
    firstSteps: [],
    goals: newGoals(true),
    birthdaySeen: 0,
    safari: { trips: 1, day: dayOf(now), made: 0, trip: null },
  };
}

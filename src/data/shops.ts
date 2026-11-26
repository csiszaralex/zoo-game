import { resaleOf } from './balance';
import type { ShopDef } from './types';

const MIN = 60_000;

const TABLE: ReadonlyArray<Omit<ShopDef, 'resale'>> = [
  { id: 'feedingStation', unlockLevel: 2, cost: 150, earn: 50, periodMs: 30 * MIN, size: 1 },
  { id: 'toyBooth', unlockLevel: 4, cost: 200, earn: 65, periodMs: 45 * MIN, size: 1 },
  { id: 'friesBooth', unlockLevel: 7, cost: 350, earn: 80, periodMs: 50 * MIN, size: 1 },
  { id: 'drinkStand', unlockLevel: 9, cost: 1000, earn: 95, periodMs: 65 * MIN, size: 1 },
];

export const ALL_SHOPS: readonly ShopDef[] = TABLE.map((s) => ({ ...s, resale: resaleOf(s.cost) }));

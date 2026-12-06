import { MINUTE_MS as MIN, resaleOf } from './balance';
import type { ShopDef } from './types';

const TABLE: ReadonlyArray<Omit<ShopDef, 'resale'>> = [
  { id: 'feedingStation', unlockLevel: 2, cost: 500, earn: 50, periodMs: 30 * MIN, size: 1 },
  { id: 'toyBooth', unlockLevel: 4, cost: 200, earn: 65, periodMs: 45 * MIN, size: 1 },
  { id: 'friesBooth', unlockLevel: 7, cost: 350, earn: 80, periodMs: 50 * MIN, size: 1 },
  { id: 'drinkStand', unlockLevel: 9, cost: 1000, earn: 95, periodMs: 65 * MIN, size: 1 },
  { id: 'restaurant', unlockLevel: 12, cost: 3000, earn: 300, periodMs: 120 * MIN, size: 2 },
  { id: 'giftShop', unlockLevel: 16, cost: 5000, earn: 420, periodMs: 150 * MIN, size: 2 },
];

export const ALL_SHOPS: readonly ShopDef[] = TABLE.map((s) => ({ ...s, resale: resaleOf(s.cost) }));

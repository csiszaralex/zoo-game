import { resaleOf } from './balance';
import type { StorageDef } from './types';

const FEED_ROOM = 150;

const TABLE: ReadonlyArray<Omit<StorageDef, 'resale'>> = [
  { id: 'waterTower', unlockLevel: 6, cost: 800, size: 2, capacity: { water: 300 } },
  {
    id: 'foodStore',
    unlockLevel: 8,
    cost: 1200,
    size: 2,
    capacity: { grass: FEED_ROOM, meat: FEED_ROOM, grain: FEED_ROOM, fish: FEED_ROOM, fruit: FEED_ROOM },
  },
];

export const ALL_STORAGE: readonly StorageDef[] = TABLE.map((s) => ({ ...s, resale: resaleOf(s.cost) }));

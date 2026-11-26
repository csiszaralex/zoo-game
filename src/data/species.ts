import { resaleOf } from './balance';
import type { SpeciesDef } from './types';

export const MODEL_KEYS = ['zebra', 'donkey', 'alpaca', 'deer', 'fox', 'wolf'] as const;

const MIN = 60_000;

/**
 * Editable table; after changing it run `pnpm simulate --calibrate` (the level curve is measured
 * from these numbers, see src/data/xpIncome.ts). Zebra feed/water xp are the original
 * full-habitat values (270 / 144) divided by maxAdults (6); groom and cuddle xp
 * are not in the research notes and are estimates.
 */
const TABLE: ReadonlyArray<Omit<SpeciesDef, 'resale'>> = [
  {
    id: 'zebra', model: 'zebra', unlockLevel: 1, cost: 80, attractiveness: 5, maxAdults: 6,
    feed: 'grass', feedUnits: 1, waterUnits: 2,
    drainMs: { feed: 90 * MIN, water: 45 * MIN, groom: 120 * MIN, cuddle: 5 * MIN },
    xp: { feed: 45, water: 24, groom: 30, cuddle: 5 },
  },
  {
    id: 'donkey', model: 'donkey', unlockLevel: 2, cost: 300, attractiveness: 8, maxAdults: 5,
    feed: 'grass', feedUnits: 1, waterUnits: 2,
    drainMs: { feed: 105 * MIN, water: 55 * MIN, groom: 140 * MIN, cuddle: 5 * MIN },
    xp: { feed: 62, water: 34, groom: 42, cuddle: 7 },
  },
  {
    id: 'alpaca', model: 'alpaca', unlockLevel: 3, cost: 500, attractiveness: 11, maxAdults: 5,
    feed: 'grass', feedUnits: 1, waterUnits: 2,
    drainMs: { feed: 120 * MIN, water: 65 * MIN, groom: 160 * MIN, cuddle: 6 * MIN },
    xp: { feed: 80, water: 44, groom: 54, cuddle: 9 },
  },
  {
    id: 'deer', model: 'deer', unlockLevel: 5, cost: 1000, attractiveness: 14, maxAdults: 4,
    feed: 'grass', feedUnits: 2, waterUnits: 2,
    drainMs: { feed: 180 * MIN, water: 90 * MIN, groom: 240 * MIN, cuddle: 6 * MIN },
    xp: { feed: 120, water: 68, groom: 80, cuddle: 12 },
  },
  {
    id: 'fox', model: 'fox', unlockLevel: 7, cost: 2000, attractiveness: 20, maxAdults: 3,
    feed: 'meat', feedUnits: 2, waterUnits: 2,
    drainMs: { feed: 240 * MIN, water: 120 * MIN, groom: 300 * MIN, cuddle: 7 * MIN },
    xp: { feed: 180, water: 100, groom: 120, cuddle: 16 },
  },
  {
    id: 'wolf', model: 'wolf', unlockLevel: 9, cost: 4000, attractiveness: 24, maxAdults: 2,
    feed: 'meat', feedUnits: 3, waterUnits: 3,
    drainMs: { feed: 360 * MIN, water: 180 * MIN, groom: 420 * MIN, cuddle: 8 * MIN },
    xp: { feed: 300, water: 170, groom: 200, cuddle: 24 },
  },
];

export const ALL_SPECIES: readonly SpeciesDef[] = TABLE.map((s) => ({ ...s, resale: resaleOf(s.cost) }));

import { MINUTE_MS as MIN, resaleOf } from './balance';
import type { SpeciesDef } from './types';

/**
 * Editable table; after changing it run `pnpm simulate --calibrate` (the level curve is measured
 * from these numbers, see src/data/xpIncome.ts). Zebra feed/water xp are the original
 * full-habitat values (270 / 144) divided by maxAdults (6); groom and cuddle xp
 * are not in the research notes and are estimates.
 * The other 28 species (docs/art/animal-models.md section A, which also gives `habitat` and `feed`)
 * follow the first six: about one per level, per-animal cost rising with the unlock level, drains,
 * stock units and maxAdults by body size, xp scaled so a full habitat earns more than any earlier species.
 * `rarity` mirrors how hard the species breeds in real zoos (rhinos, elephants, the giant panda and the cheetah are
 * famously hard, lions and zebras easy), not its unlock level; place every new species the same way.
 */
const TABLE: ReadonlyArray<Omit<SpeciesDef, 'resale'>> = [
  {
    id: 'zebra', rarity: 1, model: 'zebra', habitat: 'savanna', unlockLevel: 1, cost: 80, attractiveness: 5, maxAdults: 6,
    feed: 'grass', feedUnits: 1, waterUnits: 2,
    drainMs: { feed: 90 * MIN, water: 45 * MIN, groom: 120 * MIN, cuddle: 5 * MIN },
    xp: { feed: 45, water: 24, groom: 30, cuddle: 5 },
  },
  {
    id: 'donkey', rarity: 1, model: 'donkey', habitat: 'meadow', unlockLevel: 2, cost: 300, attractiveness: 8, maxAdults: 5,
    feed: 'grass', feedUnits: 1, waterUnits: 2,
    drainMs: { feed: 105 * MIN, water: 55 * MIN, groom: 140 * MIN, cuddle: 5 * MIN },
    xp: { feed: 62, water: 34, groom: 42, cuddle: 7 },
  },
  {
    id: 'alpaca', rarity: 1, model: 'alpaca', habitat: 'rocky', unlockLevel: 3, cost: 500, attractiveness: 11, maxAdults: 5,
    feed: 'grass', feedUnits: 1, waterUnits: 2,
    drainMs: { feed: 120 * MIN, water: 65 * MIN, groom: 160 * MIN, cuddle: 6 * MIN },
    xp: { feed: 80, water: 44, groom: 54, cuddle: 9 },
  },
  {
    id: 'raccoon', rarity: 1, model: 'raccoon', habitat: 'forest', unlockLevel: 4, cost: 700, attractiveness: 11, maxAdults: 5,
    feed: 'fruit', feedUnits: 1, waterUnits: 2,
    drainMs: { feed: 150 * MIN, water: 75 * MIN, groom: 200 * MIN, cuddle: 6 * MIN },
    xp: { feed: 78, water: 44, groom: 65, cuddle: 12 },
  },
  {
    id: 'deer', rarity: 1, model: 'deer', habitat: 'forest', unlockLevel: 5, cost: 1000, attractiveness: 14, maxAdults: 4,
    feed: 'grass', feedUnits: 2, waterUnits: 2,
    drainMs: { feed: 180 * MIN, water: 90 * MIN, groom: 240 * MIN, cuddle: 6 * MIN },
    xp: { feed: 120, water: 68, groom: 80, cuddle: 12 },
  },
  {
    id: 'goat', rarity: 1, model: 'goat', habitat: 'rocky', unlockLevel: 6, cost: 1400, attractiveness: 12, maxAdults: 5,
    feed: 'grass', feedUnits: 1, waterUnits: 2,
    drainMs: { feed: 150 * MIN, water: 75 * MIN, groom: 200 * MIN, cuddle: 6 * MIN },
    xp: { feed: 88, water: 49, groom: 73, cuddle: 13 },
  },
  {
    id: 'fox', rarity: 1, model: 'fox', habitat: 'forest', unlockLevel: 7, cost: 2000, attractiveness: 20, maxAdults: 3,
    feed: 'meat', feedUnits: 2, waterUnits: 2,
    drainMs: { feed: 240 * MIN, water: 120 * MIN, groom: 300 * MIN, cuddle: 7 * MIN },
    xp: { feed: 180, water: 100, groom: 120, cuddle: 16 },
  },
  {
    id: 'boar', rarity: 1, model: 'boar', habitat: 'forest', unlockLevel: 8, cost: 2800, attractiveness: 15, maxAdults: 4,
    feed: 'grain', feedUnits: 2, waterUnits: 2,
    drainMs: { feed: 210 * MIN, water: 105 * MIN, groom: 270 * MIN, cuddle: 7 * MIN },
    xp: { feed: 123, water: 69, groom: 99, cuddle: 15 },
  },
  {
    id: 'wolf', rarity: 2, model: 'wolf', habitat: 'forest', unlockLevel: 9, cost: 4000, attractiveness: 24, maxAdults: 2,
    feed: 'meat', feedUnits: 3, waterUnits: 3,
    drainMs: { feed: 360 * MIN, water: 180 * MIN, groom: 420 * MIN, cuddle: 8 * MIN },
    xp: { feed: 300, water: 170, groom: 200, cuddle: 24 },
  },
  {
    id: 'capybara', rarity: 1, model: 'capybara', habitat: 'swamp', unlockLevel: 10, cost: 4500, attractiveness: 10, maxAdults: 5,
    feed: 'grass', feedUnits: 1, waterUnits: 2,
    drainMs: { feed: 150 * MIN, water: 75 * MIN, groom: 200 * MIN, cuddle: 6 * MIN },
    xp: { feed: 100, water: 56, groom: 84, cuddle: 15 },
  },
  {
    id: 'meerkat', rarity: 1, model: 'meerkat', habitat: 'desert', unlockLevel: 11, cost: 5100, attractiveness: 9, maxAdults: 6,
    feed: 'meat', feedUnits: 1, waterUnits: 1,
    drainMs: { feed: 120 * MIN, water: 60 * MIN, groom: 160 * MIN, cuddle: 5 * MIN },
    xp: { feed: 86, water: 49, groom: 72, cuddle: 13 },
  },
  {
    id: 'red_panda', rarity: 3, model: 'red_panda', habitat: 'forest', unlockLevel: 12, cost: 5800, attractiveness: 11, maxAdults: 5,
    feed: 'fruit', feedUnits: 1, waterUnits: 2,
    drainMs: { feed: 150 * MIN, water: 75 * MIN, groom: 200 * MIN, cuddle: 6 * MIN },
    xp: { feed: 111, water: 63, groom: 93, cuddle: 17 },
  },
  {
    id: 'tortoise', rarity: 3, model: 'tortoise', habitat: 'meadow', unlockLevel: 13, cost: 6700, attractiveness: 15, maxAdults: 4,
    feed: 'grass', feedUnits: 2, waterUnits: 2,
    drainMs: { feed: 210 * MIN, water: 105 * MIN, groom: 270 * MIN, cuddle: 7 * MIN },
    xp: { feed: 153, water: 86, groom: 123, cuddle: 19 },
  },
  {
    id: 'hyena', rarity: 2, model: 'hyena', habitat: 'savanna', unlockLevel: 14, cost: 7600, attractiveness: 15, maxAdults: 4,
    feed: 'meat', feedUnits: 2, waterUnits: 2,
    drainMs: { feed: 210 * MIN, water: 105 * MIN, groom: 270 * MIN, cuddle: 7 * MIN },
    xp: { feed: 157, water: 89, groom: 127, cuddle: 20 },
  },
  {
    id: 'crocodile', rarity: 2, model: 'crocodile', habitat: 'swamp', unlockLevel: 15, cost: 8700, attractiveness: 16, maxAdults: 4,
    feed: 'meat', feedUnits: 2, waterUnits: 2,
    drainMs: { feed: 210 * MIN, water: 105 * MIN, groom: 270 * MIN, cuddle: 7 * MIN },
    xp: { feed: 162, water: 91, groom: 130, cuddle: 20 },
  },
  {
    id: 'okapi', rarity: 3, model: 'okapi', habitat: 'jungle', unlockLevel: 16, cost: 9900, attractiveness: 16, maxAdults: 4,
    feed: 'fruit', feedUnits: 2, waterUnits: 2,
    drainMs: { feed: 210 * MIN, water: 105 * MIN, groom: 270 * MIN, cuddle: 7 * MIN },
    xp: { feed: 166, water: 93, groom: 133, cuddle: 21 },
  },
  {
    id: 'camel', rarity: 2, model: 'camel', habitat: 'desert', unlockLevel: 17, cost: 11000, attractiveness: 22, maxAdults: 3,
    feed: 'grass', feedUnits: 3, waterUnits: 3,
    drainMs: { feed: 300 * MIN, water: 150 * MIN, groom: 360 * MIN, cuddle: 8 * MIN },
    xp: { feed: 249, water: 140, groom: 187, cuddle: 25 },
  },
  {
    id: 'reindeer', rarity: 1, model: 'reindeer', habitat: 'arctic', unlockLevel: 18, cost: 13000, attractiveness: 17, maxAdults: 4,
    feed: 'grass', feedUnits: 2, waterUnits: 2,
    drainMs: { feed: 210 * MIN, water: 105 * MIN, groom: 270 * MIN, cuddle: 7 * MIN },
    xp: { feed: 174, water: 98, groom: 140, cuddle: 22 },
  },
  {
    id: 'cheetah', rarity: 4, model: 'cheetah', habitat: 'savanna', unlockLevel: 19, cost: 15000, attractiveness: 18, maxAdults: 4,
    feed: 'meat', feedUnits: 2, waterUnits: 2,
    drainMs: { feed: 210 * MIN, water: 105 * MIN, groom: 270 * MIN, cuddle: 7 * MIN },
    xp: { feed: 178, water: 100, groom: 143, cuddle: 22 },
  },
  {
    id: 'snow_leopard', rarity: 3, model: 'snow_leopard', habitat: 'rocky', unlockLevel: 20, cost: 17000, attractiveness: 18, maxAdults: 4,
    feed: 'meat', feedUnits: 2, waterUnits: 2,
    drainMs: { feed: 210 * MIN, water: 105 * MIN, groom: 270 * MIN, cuddle: 7 * MIN },
    xp: { feed: 183, water: 103, groom: 147, cuddle: 23 },
  },
  {
    id: 'bison', rarity: 1, model: 'bison', habitat: 'meadow', unlockLevel: 21, cost: 19000, attractiveness: 25, maxAdults: 3,
    feed: 'grass', feedUnits: 3, waterUnits: 3,
    drainMs: { feed: 300 * MIN, water: 150 * MIN, groom: 360 * MIN, cuddle: 8 * MIN },
    xp: { feed: 273, water: 154, groom: 205, cuddle: 27 },
  },
  {
    id: 'brown_bear', rarity: 2, model: 'brown_bear', habitat: 'forest', unlockLevel: 22, cost: 22000, attractiveness: 25, maxAdults: 3,
    feed: 'fish', feedUnits: 3, waterUnits: 3,
    drainMs: { feed: 300 * MIN, water: 150 * MIN, groom: 360 * MIN, cuddle: 8 * MIN },
    xp: { feed: 279, water: 157, groom: 210, cuddle: 28 },
  },
  {
    id: 'hippo', rarity: 2, model: 'hippo', habitat: 'swamp', unlockLevel: 23, cost: 25000, attractiveness: 26, maxAdults: 3,
    feed: 'grass', feedUnits: 3, waterUnits: 3,
    drainMs: { feed: 300 * MIN, water: 150 * MIN, groom: 360 * MIN, cuddle: 8 * MIN },
    xp: { feed: 286, water: 161, groom: 214, cuddle: 29 },
  },
  {
    id: 'leopard', rarity: 3, model: 'leopard', habitat: 'jungle', unlockLevel: 24, cost: 28000, attractiveness: 20, maxAdults: 4,
    feed: 'meat', feedUnits: 2, waterUnits: 2,
    drainMs: { feed: 210 * MIN, water: 105 * MIN, groom: 270 * MIN, cuddle: 7 * MIN },
    xp: { feed: 199, water: 112, groom: 160, cuddle: 25 },
  },
  {
    id: 'bactrian_camel', rarity: 2, model: 'bactrian_camel', habitat: 'desert', unlockLevel: 25, cost: 32000, attractiveness: 27, maxAdults: 3,
    feed: 'grass', feedUnits: 3, waterUnits: 3,
    drainMs: { feed: 300 * MIN, water: 150 * MIN, groom: 360 * MIN, cuddle: 8 * MIN },
    xp: { feed: 298, water: 168, groom: 223, cuddle: 30 },
  },
  {
    id: 'indian_rhino', rarity: 4, model: 'indian_rhino', habitat: 'swamp', unlockLevel: 26, cost: 37000, attractiveness: 42, maxAdults: 2,
    feed: 'grass', feedUnits: 4, waterUnits: 4,
    drainMs: { feed: 360 * MIN, water: 180 * MIN, groom: 480 * MIN, cuddle: 8 * MIN },
    xp: { feed: 480, water: 270, groom: 400, cuddle: 40 },
  },
  {
    id: 'polar_bear', rarity: 4, model: 'polar_bear', habitat: 'arctic', unlockLevel: 27, cost: 42000, attractiveness: 29, maxAdults: 3,
    feed: 'fish', feedUnits: 3, waterUnits: 3,
    drainMs: { feed: 300 * MIN, water: 150 * MIN, groom: 360 * MIN, cuddle: 8 * MIN },
    xp: { feed: 310, water: 174, groom: 233, cuddle: 31 },
  },
  {
    id: 'rhino', rarity: 4, model: 'rhino', habitat: 'savanna', unlockLevel: 28, cost: 48000, attractiveness: 44, maxAdults: 2,
    feed: 'grass', feedUnits: 4, waterUnits: 4,
    drainMs: { feed: 360 * MIN, water: 180 * MIN, groom: 480 * MIN, cuddle: 8 * MIN },
    xp: { feed: 500, water: 281, groom: 416, cuddle: 42 },
  },
  {
    id: 'tiger', rarity: 2, model: 'tiger', habitat: 'jungle', unlockLevel: 29, cost: 54000, attractiveness: 30, maxAdults: 3,
    feed: 'meat', feedUnits: 3, waterUnits: 3,
    drainMs: { feed: 300 * MIN, water: 150 * MIN, groom: 360 * MIN, cuddle: 8 * MIN },
    xp: { feed: 322, water: 181, groom: 242, cuddle: 32 },
  },
  {
    id: 'asian_elephant', rarity: 4, model: 'asian_elephant', habitat: 'jungle', unlockLevel: 30, cost: 62000, attractiveness: 46, maxAdults: 2,
    feed: 'grass', feedUnits: 4, waterUnits: 4,
    drainMs: { feed: 360 * MIN, water: 180 * MIN, groom: 480 * MIN, cuddle: 8 * MIN },
    xp: { feed: 519, water: 292, groom: 433, cuddle: 43 },
  },
  {
    id: 'giraffe', rarity: 2, model: 'giraffe', habitat: 'savanna', unlockLevel: 31, cost: 71000, attractiveness: 31, maxAdults: 3,
    feed: 'grass', feedUnits: 3, waterUnits: 3,
    drainMs: { feed: 300 * MIN, water: 150 * MIN, groom: 360 * MIN, cuddle: 8 * MIN },
    xp: { feed: 335, water: 188, groom: 251, cuddle: 33 },
  },
  {
    id: 'panda', rarity: 4, model: 'panda', habitat: 'forest', unlockLevel: 32, cost: 80000, attractiveness: 32, maxAdults: 3,
    feed: 'grass', feedUnits: 3, waterUnits: 3,
    drainMs: { feed: 300 * MIN, water: 150 * MIN, groom: 360 * MIN, cuddle: 8 * MIN },
    xp: { feed: 341, water: 192, groom: 256, cuddle: 34 },
  },
  {
    id: 'elephant', rarity: 4, model: 'elephant', habitat: 'savanna', unlockLevel: 33, cost: 92000, attractiveness: 49, maxAdults: 2,
    feed: 'grass', feedUnits: 4, waterUnits: 4,
    drainMs: { feed: 360 * MIN, water: 180 * MIN, groom: 480 * MIN, cuddle: 8 * MIN },
    xp: { feed: 548, water: 308, groom: 457, cuddle: 46 },
  },
  {
    id: 'lion', rarity: 2, model: 'lion', habitat: 'savanna', unlockLevel: 34, cost: 100000, attractiveness: 33, maxAdults: 3,
    feed: 'meat', feedUnits: 3, waterUnits: 3,
    drainMs: { feed: 300 * MIN, water: 150 * MIN, groom: 360 * MIN, cuddle: 8 * MIN },
    xp: { feed: 353, water: 199, groom: 265, cuddle: 35 },
  },
];

export const ALL_SPECIES: readonly SpeciesDef[] = TABLE.map((s) => ({ ...s, resale: resaleOf(s.cost) }));

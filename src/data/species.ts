import {
  CARE_XP_SHARE,
  HEADCOUNT,
  MINUTE_MS as MIN,
  PORTIONS,
  habitatAttractivenessAt,
  habitatCostAt,
  habitatXpPerMinuteAt,
  resaleOf,
} from './balance';
import { CARE_TYPES, type CareType, type SpeciesDef, type SpeciesInput } from './types';

/**
 * Editable table of what is each species' own: unlock level, habitat, size, whether it lives in a group, drains,
 * feed, rarity. Its price, attractiveness, head count, care XP and portions are worked out from these
 * (deriveSpecies), so a new species is one row; after changing the table run `pnpm simulate --calibrate`.
 * `rarity` mirrors how hard the species breeds in real zoos (rhinos, elephants, the giant panda and the cheetah are
 * famously hard, lions and zebras easy), not its unlock level; place every new species the same way. The drains follow
 * the real animals where it is interesting (a camel drinks rarely, a hippo often); a slow drain pays more per care
 * (by its square root), so a player who comes rarely does well with it (spec 2026-12-06-breeding-4).
 * `favourite` is the equipment (src/data/equipment.ts) the real animals would use most.
 */
const TABLE: readonly SpeciesInput[] = [
  {
    id: 'zebra', rarity: 1, model: 'zebra', habitat: 'savanna', unlockLevel: 1, size: 'medium', group: true,
    feed: 'grass', favourite: 'shelter',
    drainMs: { feed: 90 * MIN, water: 45 * MIN, groom: 120 * MIN, cuddle: 50 * MIN },
  },
  {
    id: 'donkey', rarity: 1, model: 'donkey', habitat: 'meadow', unlockLevel: 2, size: 'medium', group: false,
    feed: 'grass', favourite: 'shelter',
    drainMs: { feed: 105 * MIN, water: 55 * MIN, groom: 140 * MIN, cuddle: 50 * MIN },
  },
  {
    id: 'alpaca', rarity: 1, model: 'alpaca', habitat: 'rocky', unlockLevel: 3, size: 'medium', group: true,
    feed: 'grass', favourite: 'shelter',
    drainMs: { feed: 120 * MIN, water: 65 * MIN, groom: 160 * MIN, cuddle: 60 * MIN },
  },
  {
    id: 'raccoon', rarity: 1, model: 'raccoon', habitat: 'forest', unlockLevel: 4, size: 'small', group: false,
    feed: 'fruit', favourite: 'climber',
    drainMs: { feed: 150 * MIN, water: 75 * MIN, groom: 200 * MIN, cuddle: 60 * MIN },
  },
  {
    id: 'deer', rarity: 1, model: 'deer', habitat: 'forest', unlockLevel: 5, size: 'medium', group: false,
    feed: 'grass', favourite: 'shelter',
    drainMs: { feed: 180 * MIN, water: 90 * MIN, groom: 240 * MIN, cuddle: 60 * MIN },
  },
  {
    id: 'goat', rarity: 1, model: 'goat', habitat: 'rocky', unlockLevel: 6, size: 'medium', group: true,
    feed: 'grass', favourite: 'climber',
    drainMs: { feed: 150 * MIN, water: 75 * MIN, groom: 200 * MIN, cuddle: 60 * MIN },
  },
  {
    id: 'fox', rarity: 1, model: 'fox', habitat: 'forest', unlockLevel: 7, size: 'small', group: false,
    feed: 'meat', favourite: 'shelter',
    drainMs: { feed: 240 * MIN, water: 120 * MIN, groom: 300 * MIN, cuddle: 70 * MIN },
  },
  {
    id: 'boar', rarity: 1, model: 'boar', habitat: 'forest', unlockLevel: 8, size: 'medium', group: false,
    feed: 'grain', favourite: 'pool',
    drainMs: { feed: 210 * MIN, water: 105 * MIN, groom: 270 * MIN, cuddle: 70 * MIN },
  },
  {
    id: 'wolf', rarity: 2, model: 'wolf', habitat: 'forest', unlockLevel: 9, size: 'medium', group: true,
    feed: 'meat', favourite: 'climber',
    drainMs: { feed: 360 * MIN, water: 180 * MIN, groom: 420 * MIN, cuddle: 80 * MIN },
  },
  {
    id: 'capybara', rarity: 1, model: 'capybara', habitat: 'swamp', unlockLevel: 10, size: 'small', group: true,
    feed: 'grass', favourite: 'pool',
    drainMs: { feed: 150 * MIN, water: 50 * MIN, groom: 200 * MIN, cuddle: 60 * MIN },
  },
  {
    id: 'meerkat', rarity: 1, model: 'meerkat', habitat: 'desert', unlockLevel: 11, size: 'small', group: true,
    feed: 'meat', favourite: 'shelter',
    drainMs: { feed: 120 * MIN, water: 120 * MIN, groom: 160 * MIN, cuddle: 50 * MIN },
  },
  {
    id: 'red_panda', rarity: 3, model: 'red_panda', habitat: 'forest', unlockLevel: 12, size: 'small', group: false,
    feed: 'fruit', favourite: 'climber',
    drainMs: { feed: 150 * MIN, water: 75 * MIN, groom: 200 * MIN, cuddle: 60 * MIN },
  },
  {
    id: 'tortoise', rarity: 3, model: 'tortoise', habitat: 'meadow', unlockLevel: 13, size: 'medium', group: false,
    feed: 'grass', favourite: 'shelter',
    drainMs: { feed: 300 * MIN, water: 240 * MIN, groom: 360 * MIN, cuddle: 70 * MIN },
  },
  {
    id: 'hyena', rarity: 2, model: 'hyena', habitat: 'savanna', unlockLevel: 14, size: 'medium', group: true,
    feed: 'meat', favourite: 'pool', feedUnits: 3,
    drainMs: { feed: 300 * MIN, water: 105 * MIN, groom: 360 * MIN, cuddle: 70 * MIN },
  },
  {
    id: 'crocodile', rarity: 2, model: 'crocodile', habitat: 'swamp', unlockLevel: 15, size: 'medium', group: false,
    feed: 'meat', favourite: 'pool',
    drainMs: { feed: 210 * MIN, water: 60 * MIN, groom: 270 * MIN, cuddle: 70 * MIN },
  },
  {
    id: 'okapi', rarity: 3, model: 'okapi', habitat: 'jungle', unlockLevel: 16, size: 'medium', group: false,
    feed: 'fruit', favourite: 'shelter',
    drainMs: { feed: 210 * MIN, water: 105 * MIN, groom: 270 * MIN, cuddle: 70 * MIN },
  },
  {
    id: 'camel', rarity: 2, model: 'camel', habitat: 'desert', unlockLevel: 17, size: 'large', group: false,
    feed: 'grass', favourite: 'shelter',
    drainMs: { feed: 300 * MIN, water: 480 * MIN, groom: 360 * MIN, cuddle: 80 * MIN },
  },
  {
    id: 'reindeer', rarity: 1, model: 'reindeer', habitat: 'arctic', unlockLevel: 18, size: 'medium', group: true,
    feed: 'grass', favourite: 'shelter',
    drainMs: { feed: 210 * MIN, water: 105 * MIN, groom: 270 * MIN, cuddle: 70 * MIN },
  },
  {
    id: 'cheetah', rarity: 4, model: 'cheetah', habitat: 'savanna', unlockLevel: 19, size: 'medium', group: false,
    feed: 'meat', favourite: 'climber', feedUnits: 3,
    drainMs: { feed: 300 * MIN, water: 105 * MIN, groom: 360 * MIN, cuddle: 70 * MIN },
  },
  {
    id: 'snow_leopard', rarity: 3, model: 'snow_leopard', habitat: 'rocky', unlockLevel: 20, size: 'medium', group: false,
    feed: 'meat', favourite: 'climber', feedUnits: 3,
    drainMs: { feed: 300 * MIN, water: 105 * MIN, groom: 360 * MIN, cuddle: 70 * MIN },
  },
  {
    id: 'bison', rarity: 1, model: 'bison', habitat: 'meadow', unlockLevel: 21, size: 'large', group: true,
    feed: 'grass', favourite: 'shelter',
    drainMs: { feed: 300 * MIN, water: 150 * MIN, groom: 360 * MIN, cuddle: 80 * MIN },
  },
  {
    id: 'brown_bear', rarity: 2, model: 'brown_bear', habitat: 'forest', unlockLevel: 22, size: 'large', group: false,
    feed: 'fish', favourite: 'pool',
    drainMs: { feed: 300 * MIN, water: 150 * MIN, groom: 360 * MIN, cuddle: 80 * MIN },
  },
  {
    id: 'hippo', rarity: 2, model: 'hippo', habitat: 'swamp', unlockLevel: 23, size: 'large', group: false,
    feed: 'grass', favourite: 'pool',
    drainMs: { feed: 300 * MIN, water: 90 * MIN, groom: 360 * MIN, cuddle: 80 * MIN },
  },
  {
    id: 'leopard', rarity: 3, model: 'leopard', habitat: 'jungle', unlockLevel: 24, size: 'medium', group: false,
    feed: 'meat', favourite: 'climber', feedUnits: 3,
    drainMs: { feed: 300 * MIN, water: 105 * MIN, groom: 360 * MIN, cuddle: 70 * MIN },
  },
  {
    id: 'bactrian_camel', rarity: 2, model: 'bactrian_camel', habitat: 'desert', unlockLevel: 25, size: 'large', group: false,
    feed: 'grass', favourite: 'shelter',
    drainMs: { feed: 300 * MIN, water: 480 * MIN, groom: 360 * MIN, cuddle: 80 * MIN },
  },
  {
    id: 'indian_rhino', rarity: 4, model: 'indian_rhino', habitat: 'swamp', unlockLevel: 26, size: 'large', group: false,
    feed: 'grass', favourite: 'pool',
    drainMs: { feed: 360 * MIN, water: 180 * MIN, groom: 480 * MIN, cuddle: 80 * MIN },
  },
  {
    id: 'polar_bear', rarity: 4, model: 'polar_bear', habitat: 'arctic', unlockLevel: 27, size: 'large', group: false,
    feed: 'fish', favourite: 'pool',
    drainMs: { feed: 420 * MIN, water: 150 * MIN, groom: 480 * MIN, cuddle: 80 * MIN },
  },
  {
    id: 'rhino', rarity: 4, model: 'rhino', habitat: 'savanna', unlockLevel: 28, size: 'large', group: false,
    feed: 'grass', favourite: 'pool',
    drainMs: { feed: 360 * MIN, water: 180 * MIN, groom: 480 * MIN, cuddle: 80 * MIN },
  },
  {
    id: 'tiger', rarity: 2, model: 'tiger', habitat: 'jungle', unlockLevel: 29, size: 'large', group: false,
    feed: 'meat', favourite: 'pool',
    drainMs: { feed: 420 * MIN, water: 150 * MIN, groom: 480 * MIN, cuddle: 80 * MIN },
  },
  {
    id: 'asian_elephant', rarity: 4, model: 'asian_elephant', habitat: 'jungle', unlockLevel: 30, size: 'large', group: true,
    feed: 'grass', favourite: 'pool',
    drainMs: { feed: 360 * MIN, water: 180 * MIN, groom: 480 * MIN, cuddle: 80 * MIN },
  },
  {
    id: 'giraffe', rarity: 2, model: 'giraffe', habitat: 'savanna', unlockLevel: 31, size: 'large', group: true,
    feed: 'grass', favourite: 'shelter',
    drainMs: { feed: 300 * MIN, water: 240 * MIN, groom: 360 * MIN, cuddle: 80 * MIN },
  },
  {
    id: 'panda', rarity: 4, model: 'panda', habitat: 'forest', unlockLevel: 32, size: 'large', group: false,
    feed: 'grass', favourite: 'climber',
    drainMs: { feed: 120 * MIN, water: 150 * MIN, groom: 360 * MIN, cuddle: 80 * MIN },
  },
  {
    id: 'elephant', rarity: 4, model: 'elephant', habitat: 'savanna', unlockLevel: 33, size: 'large', group: true,
    feed: 'grass', favourite: 'pool',
    drainMs: { feed: 360 * MIN, water: 180 * MIN, groom: 480 * MIN, cuddle: 80 * MIN },
  },
  {
    id: 'lion', rarity: 2, model: 'lion', habitat: 'savanna', unlockLevel: 34, size: 'large', group: true,
    feed: 'meat', favourite: 'shelter',
    drainMs: { feed: 420 * MIN, water: 150 * MIN, groom: 480 * MIN, cuddle: 80 * MIN },
  },
  {
    id: 'ibex', rarity: 1, model: 'ibex', habitat: 'rocky', unlockLevel: 36, size: 'medium', group: true,
    feed: 'grass', favourite: 'climber',
    drainMs: { feed: 240 * MIN, water: 150 * MIN, groom: 300 * MIN, cuddle: 70 * MIN },
  },
  {
    id: 'oryx', rarity: 2, model: 'oryx', habitat: 'desert', unlockLevel: 39, size: 'medium', group: true,
    feed: 'grass', favourite: 'shelter',
    drainMs: { feed: 300 * MIN, water: 420 * MIN, groom: 360 * MIN, cuddle: 70 * MIN },
  },
  {
    id: 'flamingo', rarity: 3, model: 'flamingo', habitat: 'swamp', unlockLevel: 42, size: 'small', group: true,
    feed: 'fish', favourite: 'pool',
    drainMs: { feed: 180 * MIN, water: 60 * MIN, groom: 240 * MIN, cuddle: 60 * MIN },
  },
  {
    id: 'moose', rarity: 3, model: 'moose', habitat: 'arctic', unlockLevel: 45, size: 'large', group: false,
    feed: 'grass', favourite: 'pool',
    drainMs: { feed: 300 * MIN, water: 120 * MIN, groom: 360 * MIN, cuddle: 80 * MIN },
  },
  {
    id: 'tapir', rarity: 3, model: 'tapir', habitat: 'jungle', unlockLevel: 48, size: 'medium', group: false,
    feed: 'fruit', favourite: 'shelter',
    drainMs: { feed: 240 * MIN, water: 105 * MIN, groom: 300 * MIN, cuddle: 70 * MIN },
  },
  {
    id: 'pygmy_hippo', rarity: 2, model: 'pygmy_hippo', habitat: 'swamp', unlockLevel: 51, size: 'medium', group: false,
    feed: 'grass', favourite: 'pool',
    drainMs: { feed: 270 * MIN, water: 75 * MIN, groom: 330 * MIN, cuddle: 70 * MIN },
  },
];

/**
 * A species with its values worked out (spec 2026-12-06-breeding-4 "A elv"): a full habitat costs, attracts and earns
 * what its unlock level's curve says, and the head count shares that out per animal. Care XP is the full habitat's XP
 * a minute times the care's share and the square root of drain times that care's reference drain
 * (CARE_XP_DRAIN_REF_MIN), per animal: a slow drain pays more per care, damped.
 */
/**
 * Each care's reference drain in minutes: the median drain of that care over the species table. At it a care pays its
 * CARE_XP_SHARE of the full habitat's XP a minute under steady care, so the square root weighs one species' drain
 * against the others' and leaves the shares between the cares as they are (a cuddle drains in about an hour, a feeding
 * in up to seven).
 */
export const CARE_XP_DRAIN_REF_MIN: Readonly<Record<CareType, number>> = Object.fromEntries(
  CARE_TYPES.map((c) => {
    const drains = TABLE.map((t) => t.drainMs[c] / MIN).sort((a, b) => a - b);
    const mid = drains.length / 2;
    return [c, drains.length % 2 ? drains[Math.floor(mid)] : (drains[mid - 1]! + drains[mid]!) / 2];
  }),
) as Record<CareType, number>;

export function deriveSpecies(input: SpeciesInput): SpeciesDef {
  const { valueFactor = 1, feedUnits, ...own } = input;
  const level = input.unlockLevel;
  const maxAdults = HEADCOUNT[input.size][input.group ? 'group' : 'solo'];
  const cost = Math.round((habitatCostAt(level) * valueFactor) / maxAdults);
  const xpPerMinute = habitatXpPerMinuteAt(level) * valueFactor;
  const xp = Object.fromEntries(
    CARE_TYPES.map((c) => [c, Math.max(1, Math.round((xpPerMinute * CARE_XP_SHARE[c] * Math.sqrt((input.drainMs[c] / MIN) * CARE_XP_DRAIN_REF_MIN[c])) / maxAdults))]),
  ) as Record<CareType, number>;
  return {
    ...own,
    valueFactor,
    maxAdults,
    cost,
    resale: resaleOf(cost),
    attractiveness: Math.round(((habitatAttractivenessAt(level) * valueFactor) / maxAdults) * 10) / 10,
    xp,
    feedUnits: feedUnits ?? PORTIONS[input.size].feed,
    waterUnits: PORTIONS[input.size].water,
  };
}

export const ALL_SPECIES: readonly SpeciesDef[] = TABLE.map(deriveSpecies);

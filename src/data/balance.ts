// Single home of tunable numbers.

import type { CareType, SpeciesSize } from './types';

export const MINUTE_MS = 60_000;
export const HOUR_MS = 60 * MINUTE_MS;

/** Away at least this long, the player gets a summary of what waits for them (AwayCard) instead of toasts. */
export const AWAY_CARD_MS = HOUR_MS;
/** How often a running game notes that the player is here (markPlayed, src/game/away.ts). */
export const PLAYED_AT_STEP_MS = MINUTE_MS;

export const START_COINS = 1000;
export const START_PREMIUM = 10;
export const GRID_SIZE = 15;
export const ENTRANCE = { x: 7, y: 14 } as const;
/** A care action is only available when the meter is at least this empty (0..1). */
export const CARE_MIN_EMPTINESS = 0.1;
/** The care meters are shown on this many steps: a step is ceil(fullness * CARE_SCALE_STEPS). */
export const CARE_SCALE_STEPS = 5;
/** A meter at this step or below (40% full or less with 5 steps) is drawn as urgent. */
export const CARE_URGENT_STEP = 2;
/** A care leaving every meter of a habitat at least this full (0..1) starts its care bonus (src/game/careBonus.ts). */
export const CARE_BONUS_THRESHOLD = 0.9;
/** The first care of each kind a habitat gets in a day pays this many times its XP (firstCareOfDay, src/game/meters.ts). */
export const FIRST_CARE_OF_DAY_FACTOR = 2;
/** How long a care bonus lasts from the care that started or last extended it. */
export const CARE_BONUS_MS = 6 * HOUR_MS;
/** The care bonus multiplies the habitat's whole attractiveness by this (attractivenessOf). */
export const CARE_BONUS_FACTOR = 1.2;
/** Longest time a shop accrues before collecting; every shop's periodMs divides it, so collecting at the cap loses no part of a cycle. */
export const SHOP_ACCRUAL_CAP_MS = 12 * HOUR_MS;
export const LEVEL_UP_PREMIUM = 3;

// Shop income curve (spec 2026-12-15-shop-curve-design.md; checked by the test describe "shop income curve" in src/data/data.test.ts).
/** Hourly coins per tile of a 1x1 shop at unlock level 2, the start of the curve (shopEarnPerTileHour in src/data/shops.ts). */
export const SHOP_BASE_TILE_HOUR = 100;
/** Per-level growth of the per-tile income up to the highest species unlock level (tuned so the shops bring about a quarter of the collected coins of the reference player, see the test in src/sim/balance.test.ts). */
export const SHOP_GROWTH_EARLY = 1.038;
/** Per-level growth after the highest species unlock level; it stays below SHOP_GROWTH_EARLY. */
export const SHOP_GROWTH_LATE = 1.02;
/** A 2x2 shop earns this many times the 1x1 base per tile. */
export const SHOP_BIG_BONUS = 1.5;
/** A shop costs this many hours of its own income. */
export const SHOP_PAYBACK_HOURS = 5;

// Shop tile limit (spec 2026-12-15-shop-curve-design.md "Az átnézés után"; shopTileLimit in src/game/economy.ts).
/** The most tiles the shops of a zoo may cover on the plot alone (AREA_SHOP_TILES adds to it): the reference player's shop slots there, so its measured shop share holds for every player. */
export const SHOP_TILES_MAX = 14;
/** Shop tiles allowed at level 0, before the per-level growth. */
export const SHOP_TILES_BASE = 2;
/** One more shop tile is allowed every this many levels. */
export const SHOP_TILES_LEVELS = 3;

/** Pieces of trash a bin holds before it must be emptied. */
export const BIN_CAPACITY = 20;
/** Visitors within this many tiles (Chebyshev distance) of a bin that is not full drop no trash. */
export const BIN_RADIUS = 3;

// Trash (spec "Szemét"): visitors drop a piece now and then on the connected paths; it lowers the visitors until cleaned.
/**
 * Visitors per piece of trash dropped on a clean park; each piece on the ground stretches the time to the next one
 * TRASH_SLOWDOWN times, so the trash piles up logarithmically (#38). Tuned to the targets of the balance test
 * "trash curve" (src/sim/balance.test.ts).
 */
export const TRASH_VISITORS_PER_PIECE = 90;
export const TRASH_SLOWDOWN = 1.6;
/** A path tile at most this many tiles (Chebyshev distance) from a shop gets trash TRASH_SHOP_WEIGHT times as often. */
export const TRASH_SHOP_RADIUS = 2;
export const TRASH_SHOP_WEIGHT = 2;
/** Pieces a path tile holds; a piece falling on a full tile without a bin nearby is lost. */
export const TRASH_MAX_PER_TILE = 3;
/** Visitors lost per piece on the ground, at most TRASH_PENALTY_MAX. */
export const TRASH_PENALTY_PER_PIECE = 0.01;
export const TRASH_PENALTY_MAX = 0.3;
/** XP per piece picked up from the ground, and per piece emptied from a bin. */
export const TRASH_XP_GROUND = 1;
export const TRASH_XP_BIN = 2;

/** Share of the cost refunded on selling (shops, habitats, decorations, species, paths). */
export const RESALE_RATE = 0.2;

export function resaleOf(cost: number): number {
  return Math.floor(cost * RESALE_RATE);
}

/** The late levels: 30 active minutes from level 10, growing one a level from LATE_LEVELS_FROM to 45 at LATE_LEVELS_TO. */
const LATE_LEVELS_FROM = 15;
const LATE_LEVELS_TO = 30;

/**
 * Minutes of active play a level should take: 3 at level 1, +1 per level up to 11 at level 9
 * (levels 1-9 within the spec's 3-15), then 30 from level 10 (spec: about 30 after level 10, one
 * level a day), growing from level 15 to 45 at level 30 and flat after it (spec breeding "Hosszabb
 * késői szintek").
 * Levels 1-9 stay below the reference player's 12-minute session: its income comes in bursts at
 * the start of each session (meters drain in between), so a level needing more than one session's
 * XP takes two sessions (24 active minutes). Measured by src/sim/balance.test.ts.
 */
export function targetMinutes(level: number): number {
  if (level < 10) return 2 + level;
  return 30 + Math.min(Math.max(level, LATE_LEVELS_FROM), LATE_LEVELS_TO) - LATE_LEVELS_FROM;
}

/** Coins granted per level-up: LEVEL_UP_COINS_BASE + level * LEVEL_UP_COINS_PER_LEVEL. */
export const LEVEL_UP_COINS_BASE = 50;
export const LEVEL_UP_COINS_PER_LEVEL = 25;

export function levelUpCoins(level: number): number {
  return LEVEL_UP_COINS_BASE + level * LEVEL_UP_COINS_PER_LEVEL;
}

/**
 * Visitors per hour per point of attractiveness. VISITORS_PER_ATTRACTIVENESS * TICKET_PRICE (5 coins
 * per point per hour) is pinned by the starter-zoo test in src/game/economy.test.ts; the economy is
 * tuned through costs, shop numbers and the main building cap instead (src/sim/balance.test.ts).
 */
export const VISITORS_PER_ATTRACTIVENESS = 1;
/** Coins per visitor, see VISITORS_PER_ATTRACTIVENESS. A starter zoo (meadow + 2 zebras, attractiveness 20) earns 100 coins/h. */
export const TICKET_PRICE = 5;
/** The levels at which the main building gets a larger look, the first one from the start; its look changes nothing else. */
export const MAIN_BUILDING_LEVELS = [1, 10, 25, 40] as const;

export const MAIN_BUILDING_BASE_CAP_MS = 1 * HOUR_MS;
export const MAIN_BUILDING_CAP_PER_LEVEL_MS = 0.11 * HOUR_MS;

/** Longest time admissions accrue before collecting: grows with level, never above SHOP_ACCRUAL_CAP_MS. */
export function mainBuildingCapMs(level: number): number {
  return Math.min(SHOP_ACCRUAL_CAP_MS, MAIN_BUILDING_BASE_CAP_MS + level * MAIN_BUILDING_CAP_PER_LEVEL_MS);
}

/** How hard a species is to breed, 1 (easiest) to 4 (rarest); every per-rarity table in BREEDING is indexed by rarity - 1. */
export type Rarity = 1 | 2 | 3 | 4;

/**
 * Breeding numbers (spec "Születés", "Kölyök", "Rokonság"). First estimates; the breeding plan 3 tunes them with the
 * simulator. Per-rarity tables are indexed by rarity - 1.
 */
export const BREEDING = {
  /** Mean time between spontaneous births of an eligible pair; the rarest species never breed on their own. */
  spontaneousMeanMs: [24 * HOUR_MS, 48 * HOUR_MS, 96 * HOUR_MS, Infinity],
  /** How long a paid pairing takes. */
  pairMs: [1 * HOUR_MS, 2 * HOUR_MS, 3 * HOUR_MS, 4 * HOUR_MS],
  /** Success chance of a paid pairing between unrelated animals. */
  pairChance: [0.9, 0.8, 0.65, 0.5],
  /** Pairing fee as a share of the species' price: a cub must never cost less than it sells for (RESALE_RATE, src/game/genetics.test.ts). */
  pairFeeRate: 0.2,
  /** Rest after a failed pairing before the two animals can pair again. */
  restMs: 2 * HOUR_MS,
  /** Time from birth to adulthood. */
  growMs: [12 * HOUR_MS, 24 * HOUR_MS, 36 * HOUR_MS, 48 * HOUR_MS],
  /** A pair's chance is multiplied by max(0, 1 - kinshipPenalty * kinship): siblings (0.25) breed at half the chance. */
  kinshipPenalty: 2,
  /** Generations back on each side within which a common ancestor counts for kinship (src/game/family.ts kinship). */
  kinshipGenerations: 5,
  /** Share of bought animals carrying one copy of a colour gene (GeneDef.carrierChance). */
  carrierChance: 0.1,
  /** Time a cub spends in the nursery until it is grown up (spec: at most about 4 hours for the rarest). */
  nurseryMs: [1 * HOUR_MS, 2 * HOUR_MS, 3 * HOUR_MS, 4 * HOUR_MS],
  /** Nursery and gene test fees as a share of the species' price, and how long a gene test takes. */
  nurseryFeeRate: 0.1,
  geneTestFeeRate: 0.2,
  geneTestMs: 1 * HOUR_MS,
  /** XP for a birth: the species' feed XP times this. With the low fee it repays the places kept free for cubs, so a zoo that breeds does not fall behind. */
  birthXpRate: 5,
  /** Attractiveness multiplier of a cub and of an animal showing a colour variant. */
  cubAttractivenessRate: 1.5,
  variantAttractivenessRate: 2,
} as const;

// Species values (spec 2026-12-06-breeding-4 "A elv"): a full habitat is worth its species' unlock level, and the
// head count shares that out, so a size makes no species better or worse. Each curve is base * level^power *
// growth^(level - 1). The cost and attractiveness parameters started as a least-squares fit (on the logarithm) to the
// hand-made species table they replace; the cost grows 7% a level instead of the fitted 4.4% (Alex, 2026-12-07): with
// the mixed reference player the fitted prices left millions of coins unspent from day 44. The XP curve grows 4% a
// level (Alex, 2026-12-06), so a newer species always comes to be worth more. `pnpm simulate --calibrate` measures the level curve.
// A care's XP grows with the square root of its drain (CARE_XP_DRAIN_REF_MIN, species.ts): a slow drain pays more per care, so a
// player who comes rarely does well with it, but not so much that it outweighs the newer species.

/** Animals of a size in a habitat: alone, or living in a group (a herd, a pack, a mob). */
export const HEADCOUNT: Readonly<Record<SpeciesSize, { solo: number; group: number }>> = {
  small: { solo: 8, group: 10 },
  medium: { solo: 5, group: 6 },
  large: { solo: 3, group: 4 },
};

/** Units of feed and of water per animal for a feeding or a watering from an empty meter, by size. */
export const PORTIONS: Readonly<Record<SpeciesSize, { feed: number; water: number }>> = {
  small: { feed: 1, water: 1 },
  medium: { feed: 2, water: 2 },
  large: { feed: 4, water: 3 },
};

/** Share of a full habitat's XP a minute each care pays at its reference drain (CARE_XP_DRAIN_REF_MIN, the median of the species table); sums to 1. */
export const CARE_XP_SHARE: Readonly<Record<CareType, number>> = { feed: 0.16, water: 0.17, groom: 0.09, cuddle: 0.58 };

const curve = (base: number, power: number, growth: number) => (level: number) => base * level ** power * growth ** (level - 1);

/** Coins a full habitat of a species unlocked at `level` costs. */
export const habitatCostAt = curve(499.1, 1.329, 1.07);
/** Attractiveness of a full habitat of a species unlocked at `level` (without the habitat's own). */
export const habitatAttractivenessAt = curve(37.4, 0.132, 1.0148);
/** XP a minute a full habitat of a species unlocked at `level` earns under steady care at the reference drains (CARE_XP_DRAIN_REF_MIN). */
export const habitatXpPerMinuteAt = curve(13.4, 0, 1.04);

/**
 * Each further connected habitat of the same species attracts this much of the one before it (the second 80%, the
 * third 64%; spec 2026-12-06-breeding-4 "Csökkenő hozam"): many of one species earn XP well, but little money.
 */
export const REPEAT_ATTRACTIVENESS = 0.8;
/** A decoration repeats another of its kind that stands at most this many tiles away; farther off it counts in full again. */
export const REPEAT_DECOR_RADIUS = 3;
/** A repeated decoration never attracts less than this share, so a hedge or a row of flower beds stays worth building. */
export const REPEAT_DECOR_MIN = 0.5;

/** A habitat whose animals are at home in its type (SpeciesDef.habitat) attracts this much more. */
export const HOME_BONUS = 0.25;

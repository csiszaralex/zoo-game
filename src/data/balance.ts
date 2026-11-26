// Single home of tunable numbers. Formulas for levels (Task 5) and economy (Task 7) are added later.

export const START_COINS = 1000;
export const START_PREMIUM = 10;
export const GRID_SIZE = 15;
export const ENTRANCE = { x: 7, y: 14 } as const;
/** A care action is only available when the meter is at least this empty (0..1). */
export const CARE_MIN_EMPTINESS = 0.1;
export const SHOP_ACCRUAL_CAP_MS = 12 * 3600_000;
export const LEVEL_UP_PREMIUM = 3;

export const PATH_COST = 5;
/** Share of the cost refunded on selling (shops, habitats, decorations, species, paths). */
export const RESALE_RATE = 0.2;
export const PATH_RESALE = Math.floor(PATH_COST * RESALE_RATE);

export function resaleOf(cost: number): number {
  return Math.floor(cost * RESALE_RATE);
}

/** Minutes of active play a level should take: 3 at level 1, rising linearly to 30 at level 10, then flat. */
export function targetMinutes(level: number): number {
  return level < 10 ? 3 + ((level - 1) * 12) / 9 : 30;
}

/** Habitats a typical active zoo is assumed to care for (placeholder, recalibrated in Task 8). */
export const ASSUMED_ACTIVE_HABITATS = 3;

/** Coins granted per level-up: LEVEL_UP_COINS_BASE + level * LEVEL_UP_COINS_PER_LEVEL. */
export const LEVEL_UP_COINS_BASE = 50;
export const LEVEL_UP_COINS_PER_LEVEL = 25;

export function levelUpCoins(level: number): number {
  return LEVEL_UP_COINS_BASE + level * LEVEL_UP_COINS_PER_LEVEL;
}

export const HOUR_MS = 3600_000;

/** Visitors per hour per point of attractiveness (placeholder, recalibrated in Task 8). */
export const VISITORS_PER_ATTRACTIVENESS = 1;
/** Coins per visitor (placeholder, recalibrated in Task 8). A starter zoo (meadow + 2 zebras, attractiveness 20) earns 100 coins/h. */
export const TICKET_PRICE = 5;
export const MAIN_BUILDING_BASE_CAP_MS = 2 * HOUR_MS;
export const MAIN_BUILDING_CAP_PER_LEVEL_MS = 0.5 * HOUR_MS;

/** Longest time admissions accrue before collecting: grows with level, never above SHOP_ACCRUAL_CAP_MS. */
export function mainBuildingCapMs(level: number): number {
  return Math.min(SHOP_ACCRUAL_CAP_MS, MAIN_BUILDING_BASE_CAP_MS + level * MAIN_BUILDING_CAP_PER_LEVEL_MS);
}

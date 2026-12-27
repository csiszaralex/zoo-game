import { ALL_GENES } from './genes';
import { ALL_SPECIES } from './species';
import type { GeneDef } from './types';

// The safari (src/game/safari.ts): a short trip a day over a grid of cards, following tracks to an animal that carries a
// colour gene. The numbers below were set with `pnpm simulate-safari` (tools/simulateSafari.ts).

export const SAFARI_REGIONS = ['savanna', 'highland', 'jungle'] as const;
export type SafariRegion = (typeof SAFARI_REGIONS)[number];

/** The habitats whose animals live in a region. */
const REGION_HABITATS: Readonly<Record<SafariRegion, readonly string[]>> = {
  savanna: ['savanna', 'desert'],
  highland: ['meadow', 'forest', 'rocky', 'arctic'],
  jungle: ['swamp', 'jungle'],
};

export const SAFARI_UNLOCK_LEVEL = 7;
/** One trip comes every day, and this many wait at most, so a day off is not lost. */
export const SAFARI_TRIPS_MAX = 3;

/** The cards lie in a square this wide; the car starts in the middle of the bottom row. */
export const SAFARI_SIZE = 5;
export const SAFARI_START = SAFARI_SIZE * (SAFARI_SIZE - 1) + Math.floor(SAFARI_SIZE / 2);
/** The animal is at least this many steps from the start. */
export const SAFARI_MIN_STEPS = 4;

export const SAFARI_FUEL = 10;
/** Fuel to drive onto a card. */
export const SAFARI_ROAD_COST = 1;
export const SAFARI_ROUGH_COST = 2;
export const SAFARI_ROUGH_CHANCE = 0.35;
/** What a flat tyre takes on top. */
export const SAFARI_FLAT_COST = 2;
/** Once a trip: this much more fuel for this much premium. */
export const SAFARI_REFILL = { fuel: 3, premium: 3 } as const;

/** What the cards hide besides the animal; the rest are empty. */
export const SAFARI_CARDS = { tracks: 6, coins: 3, feed: 3, flat: 3 } as const;
/** Pieces of feed under a card. */
export const SAFARI_FEED = 20;

/** The genes whose carriers can be met in `region` by a player of `level`: of the species they can buy already. */
export function safariGenes(region: SafariRegion, level: number): GeneDef[] {
  const here = new Set(ALL_SPECIES.filter((s) => s.unlockLevel <= level && REGION_HABITATS[region].includes(s.habitat)).map((s) => s.id));
  return ALL_GENES.filter((g) => g.textureReady && here.has(g.speciesId));
}

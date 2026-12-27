import { HOUR_MS } from './balance';
import { BREEDING_CENTRE } from './centre';
import type { SpeciesDef } from './types';

// What premium buys (docs/game/how-the-game-works.md 7.3): help with a job or a bloodline, never coins, XP or a species.
// The safari's refill is SAFARI_REFILL (safari.ts).

/** Ending a pairing, a nursery stay or a gene test at once, for every hour begun of what is left. */
export const FINISH_PREMIUM_PER_HOUR = 2;
/** From this level on: before it a single birth is worth several levels, whose premium would pay for the next one. */
export const FINISH_UNLOCK_LEVEL = BREEDING_CENTRE.unlockLevel;
/** Choosing the animal the next safari trip looks for. */
export const SAFARI_CHOICE_PREMIUM = 5;

export const finishPremium = (leftMs: number): number => FINISH_PREMIUM_PER_HOUR * Math.max(1, Math.ceil(leftMs / HOUR_MS));

/** Making a carrier surely pass on a gene in one pairing: more for the species that are harder to breed. */
export const steerPremium = (species: Pick<SpeciesDef, 'rarity'>): number => 2 + species.rarity;

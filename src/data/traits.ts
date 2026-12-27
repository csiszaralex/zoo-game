import { BREEDING, CARE_BONUS_FACTOR, HOUR_MS, SHOP_ACCRUAL_CAP_MS } from './balance';
import { LANDSCAPE_BONUS } from './areas';
import { SAFARI_FUEL } from './safari';

// The park's traits (docs/game/how-the-game-works.md 7.8): at three late levels the player picks one of three lasting rules.

export const TRAIT_IDS = ['night', 'family', 'caring', 'research', 'colourful', 'explorer', 'market', 'decorated', 'scenic'] as const;
export type TraitId = (typeof TRAIT_IDS)[number];

/** A level that offers a choice, and what there is to choose from. The first pick is free. */
export interface TraitChoice {
  level: number;
  traits: readonly TraitId[];
}

export const TRAIT_CHOICES: readonly TraitChoice[] = [
  { level: 35, traits: ['night', 'family', 'caring'] },
  { level: 45, traits: ['research', 'colourful', 'explorer'] },
  { level: 55, traits: ['market', 'decorated', 'scenic'] },
];

/** The choice that offers `trait`. */
export const choiceOf = (trait: TraitId): TraitChoice => TRAIT_CHOICES.find((c) => c.traits.includes(trait))!;

/** Changing a trait costs this many hours of admissions (traitCost). */
export const TRAIT_SWAP_HOURS = 12;

/** The numbers a trait can change. */
export interface ParkRules {
  /** Added to the main building's accrual cap (mainBuildingCapMs). */
  mainCapExtraMs: number;
  /** Attractiveness of a cub and of a visible colour variant, times a plain adult's. */
  cubRate: number;
  variantRate: number;
  /** Attractiveness of a habitat while its care bonus runs, times its own. */
  careBonusFactor: number;
  /** A gene test's fee as a share of the species' price, and its time. */
  geneTestFeeRate: number;
  geneTestMs: number;
  /** Fuel a safari trip starts with. */
  safariFuel: number;
  /** Longest time a shop earns before collecting; a shop stops at its last whole cycle within it (shopCapMs). */
  shopCapMs: number;
  /** Decorations attract this many times their own value. */
  decorRate: number;
  /** A habitat beside a landscape feature attracts this much more. */
  landscapeBonus: number;
}

/** The numbers of a park without traits. */
export const BASE_RULES: ParkRules = {
  mainCapExtraMs: 0,
  cubRate: BREEDING.cubAttractivenessRate,
  variantRate: BREEDING.variantAttractivenessRate,
  careBonusFactor: CARE_BONUS_FACTOR,
  geneTestFeeRate: BREEDING.geneTestFeeRate,
  geneTestMs: BREEDING.geneTestMs,
  safariFuel: SAFARI_FUEL,
  shopCapMs: SHOP_ACCRUAL_CAP_MS,
  decorRate: 1,
  landscapeBonus: LANDSCAPE_BONUS,
};

/** What each trait puts in place of BASE_RULES. */
export const TRAIT_RULES: Readonly<Record<TraitId, Partial<ParkRules>>> = {
  night: { mainCapExtraMs: 3 * HOUR_MS },
  family: { cubRate: 2 },
  caring: { careBonusFactor: 1.3 },
  research: { geneTestFeeRate: BREEDING.geneTestFeeRate / 2, geneTestMs: BREEDING.geneTestMs / 2 },
  colourful: { variantRate: 2.5 },
  explorer: { safariFuel: 12 },
  market: { shopCapMs: 18 * HOUR_MS },
  decorated: { decorRate: 1.25 },
  scenic: { landscapeBonus: 0.3 },
};

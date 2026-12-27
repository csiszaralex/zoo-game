import { BASE_RULES, TICKET_PRICE, TRAIT_CHOICES, TRAIT_RULES, TRAIT_SWAP_HOURS, choiceOf, getShop, mainBuildingCapMs, type ParkRules, type TraitChoice, type TraitId } from '../data';
import type { GameState } from './types';

/** The numbers in force in this park: the usual ones, with those its traits change. */
export function parkRules(state: Pick<GameState, 'traits'>): ParkRules {
  if (state.traits.length === 0) return BASE_RULES;
  return Object.assign({ ...BASE_RULES }, ...state.traits.map((id) => TRAIT_RULES[id])) as ParkRules;
}

/** Longest time the park's admissions accrue before collecting. */
export const mainCapMs = (state: Pick<GameState, 'traits' | 'level'>): number => mainBuildingCapMs(state.level) + parkRules(state).mainCapExtraMs;

/** Longest time a shop earns before collecting: the whole cycles that fit the rules' cap, since a part of one pays nothing. */
export function shopCapMs(defId: string, rules: ParkRules): number {
  const { periodMs } = getShop(defId);
  return Math.floor(rules.shopCapMs / periodMs) * periodMs;
}

/** The park's trait from `choice`, or undefined before the player has picked one. */
export const pickedTrait = (state: Pick<GameState, 'traits'>, choice: TraitChoice): TraitId | undefined => choice.traits.find((id) => state.traits.includes(id));

/** The first choice the level offers that the player has not made yet, if any. */
export const openTraitChoice = (state: Pick<GameState, 'traits' | 'level'>): TraitChoice | undefined =>
  TRAIT_CHOICES.find((c) => c.level <= state.level && pickedTrait(state, c) === undefined);

/** Coins picking `trait` costs: nothing the first time, TRAIT_SWAP_HOURS of admissions at `visitors` an hour in place of another. */
export const traitCost = (state: Pick<GameState, 'traits'>, trait: TraitId, visitors: number): number =>
  pickedTrait(state, choiceOf(trait)) === undefined ? 0 : Math.round(visitors * TICKET_PRICE * TRAIT_SWAP_HOURS);

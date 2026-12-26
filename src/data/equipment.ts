import { TICKET_PRICE, VISITORS_PER_ATTRACTIVENESS } from './balance';
import type { EquipmentKind, HabitatDef, SpeciesDef } from './types';

// The equipment of a habitat: one piece of the player's choice (Command 'equip'), a favourite of some species.

export const EQUIPMENT_KINDS = ['pool', 'climber', 'shelter'] as const satisfies readonly EquipmentKind[];
/** The level from which habitats can be equipped. */
export const EQUIPMENT_UNLOCK_LEVEL = 8;
/** How much a piece adds to its habitat's whole attractiveness (0.1 = +10%), and how much one the species likes best adds. */
export const EQUIPMENT_BONUS = 0.1;
export const EQUIPMENT_FAVOURITE_BONUS = 0.2;
/**
 * A favourite piece costs this many hours of the admissions it brings in a full habitat (equipmentCost). The main building
 * holds only a few hours (mainBuildingCapMs), so for a player collecting three times a day this is one to three days.
 */
export const EQUIPMENT_PAYBACK_HOURS = 18;
/** Prices are whole multiples of this. */
const PRICE_STEP = 50;

/**
 * Coins a piece costs in a habitat of type `habitat` where `species` lives, whichever piece it is: it follows what the
 * piece brings, not the price of the animals, which grows far faster over the levels.
 */
export function equipmentCost(habitat: HabitatDef, species: SpeciesDef): number {
  const full = habitat.attractiveness + species.maxAdults * species.attractiveness;
  const coinsAnHour = full * EQUIPMENT_FAVOURITE_BONUS * VISITORS_PER_ATTRACTIVENESS * TICKET_PRICE;
  return Math.round((coinsAnHour * EQUIPMENT_PAYBACK_HOURS) / PRICE_STEP) * PRICE_STEP;
}

/** The bonus of piece `kind` for `species` (EQUIPMENT_FAVOURITE_BONUS for its favourite). */
export function equipmentBonus(kind: EquipmentKind, species: SpeciesDef): number {
  return kind === species.favourite ? EQUIPMENT_FAVOURITE_BONUS : EQUIPMENT_BONUS;
}

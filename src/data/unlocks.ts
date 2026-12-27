import { ALL_AREAS } from './areas';
import { BREEDING_CENTRE, CENTRE_SLOTS } from './centre';
import { ALL_DECORATIONS } from './decorations';
import { EQUIPMENT_KINDS, EQUIPMENT_UNLOCK_LEVEL } from './equipment';
import { ALL_HABITATS } from './habitats';
import { SPECIES_WITH_MODEL } from './models';
import { SAFARI_UNLOCK_LEVEL } from './safari';
import { ALL_SHOPS } from './shops';
import { ALL_STORAGE } from './storage';
import { ALL_PATHS } from './paths';
import { TRAIT_CHOICES } from './traits';

/**
 * Something a level makes available: a species to buy, a habitat, shop, decoration, storage building or path type to
 * build, the breeding centre, a place to buy in it (id: its CentreSlotKind; the first place comes with the centre and is
 * not listed), a piece of habitat equipment (id: its EquipmentKind), an area to buy beside the plot (id: its AreaId), or a new thing to do (the safari, a trait to pick for the park).
 */
export interface Unlock {
  kind: 'species' | 'habitat' | 'shop' | 'decor' | 'centre' | 'centreSlot' | 'storage' | 'path' | 'equipment' | 'area' | 'feature';
  id: string;
}

/** The highest level that opens a species the player can buy; the spec wants every level up to it to unlock something. */
export const LAST_CONTENT_LEVEL = Math.max(...SPECIES_WITH_MODEL.map((s) => s.unlockLevel));

/**
 * Everything whose unlockLevel is `level`: species first, then habitats, shops and decorations, each in table order.
 * Species still waiting for a model (PENDING_MODELS) are left out, because the player cannot buy them. Then the
 * breeding centre and its places, then the storage buildings, the path types, the equipment, the areas, the safari and the park's traits.
 */
export function unlocksAt(level: number): Unlock[] {
  const of = (kind: Unlock['kind'], list: readonly { id: string; unlockLevel: number }[]): Unlock[] =>
    list.filter((d) => d.unlockLevel === level).map((d) => ({ kind, id: d.id }));
  return [
    ...of('species', SPECIES_WITH_MODEL),
    ...of('habitat', ALL_HABITATS),
    ...of('shop', ALL_SHOPS),
    ...of('decor', ALL_DECORATIONS),
    ...of('centre', [BREEDING_CENTRE]),
    ...CENTRE_SLOTS.filter((s) => s.cost > 0 && s.unlockLevel === level).map((s) => ({ kind: 'centreSlot' as const, id: s.kind })),
    ...of('storage', ALL_STORAGE),
    ...of('path', ALL_PATHS),
    ...of('equipment', EQUIPMENT_KINDS.map((id) => ({ id, unlockLevel: EQUIPMENT_UNLOCK_LEVEL }))),
    ...of('area', ALL_AREAS),
    ...of('feature', [{ id: 'safari', unlockLevel: SAFARI_UNLOCK_LEVEL }, ...TRAIT_CHOICES.map((c) => ({ id: 'trait', unlockLevel: c.level }))]),
  ];
}

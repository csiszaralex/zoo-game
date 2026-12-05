import { ALL_DECORATIONS } from './decorations';
import { ALL_HABITATS } from './habitats';
import { SPECIES_WITH_MODEL } from './models';
import { ALL_SHOPS } from './shops';

/** Something a level makes available: a species to buy, or a habitat, shop or decoration to build. */
export interface Unlock {
  kind: 'species' | 'habitat' | 'shop' | 'decor';
  id: string;
}

/**
 * Everything whose unlockLevel is `level`: species first, then habitats, shops and decorations, each in table order.
 * Species still waiting for a model (PENDING_MODELS) are left out, because the player cannot buy them.
 */
export function unlocksAt(level: number): Unlock[] {
  const of = (kind: Unlock['kind'], list: readonly { id: string; unlockLevel: number }[]): Unlock[] =>
    list.filter((d) => d.unlockLevel === level).map((d) => ({ kind, id: d.id }));
  return [
    ...of('species', SPECIES_WITH_MODEL),
    ...of('habitat', ALL_HABITATS),
    ...of('shop', ALL_SHOPS),
    ...of('decor', ALL_DECORATIONS),
  ];
}

import type { StockItem } from '../data';
import type { GameState } from '../game';
import { animalHome } from './animalInfo';

/** The side panel on screen; at most one at a time. The stock panel's `focus` is the item it scrolls to and rings. */
export type OpenPanel =
  | { kind: 'build' }
  | { kind: 'stock'; focus?: StockItem }
  | { kind: 'settings' }
  | { kind: 'habitat'; id: number }
  | { kind: 'animal'; habitatId: number; animalId: number }
  | { kind: 'centre'; id: number }
  | null;

/** Whether habitat `id` still stands in `state`. */
export const hasHabitat = (state: GameState, id: number) => state.objects.some((o) => o.id === id && o.kind === 'habitat');

/**
 * The panel after the game state changed: a habitat or centre panel closes once its object is gone. An animal sheet follows
 * its animal into another habitat (moved); once the animal is gone (sold) the habitat panel comes back, and once
 * the habitat is gone too, everything closes.
 */
export function followState(p: OpenPanel, state: GameState): OpenPanel {
  if (p?.kind === 'habitat') return hasHabitat(state, p.id) ? p : null;
  if (p?.kind === 'centre') return state.objects.some((o) => o.id === p.id && o.kind === 'centre') ? p : null;
  if (p?.kind !== 'animal') return p;
  const home = animalHome(state, p.animalId);
  if (home) return home.id === p.habitatId ? p : { ...p, habitatId: home.id };
  return hasHabitat(state, p.habitatId) ? { kind: 'habitat', id: p.habitatId } : null;
}

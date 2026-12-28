import type { StockItem } from '../data';
import type { GameState } from '../game';
import { animalHome } from './animalInfo';
import type { Mode } from './mode';

/** The side panel on screen; at most one at a time. The stock panel's `focus` is the item it scrolls to and rings, the album's `speciesId` the page it shows. */
export type OpenPanel =
  | { kind: 'build' }
  | { kind: 'stock'; focus?: StockItem }
  | { kind: 'settings' }
  | { kind: 'help' }
  | { kind: 'goals' }
  | { kind: 'traits' }
  | { kind: 'safari' }
  | { kind: 'album'; speciesId?: string }
  | { kind: 'habitat'; id: number }
  | { kind: 'animal'; habitatId: number; animalId: number; /** The breeding centre whose panel it was opened from. */ centreId?: number }
  | { kind: 'centre'; id: number }
  | { kind: 'shop'; id: number }
  | null;

/** Whether habitat `id` still stands in `state`. */
export const hasHabitat = (state: GameState, id: number) => state.objects.some((o) => o.id === id && o.kind === 'habitat');

/**
 * The panel after the game state changed: a habitat, centre or shop panel closes once its object is gone. An animal sheet follows
 * its animal into another habitat (moved); once the animal is gone (sold) the habitat panel comes back, and once
 * the habitat is gone too, everything closes.
 */
export function followState(p: OpenPanel, state: GameState): OpenPanel {
  if (p?.kind === 'habitat') return hasHabitat(state, p.id) ? p : null;
  if (p?.kind === 'centre' || p?.kind === 'shop') return state.objects.some((o) => o.id === p.id && o.kind === p.kind) ? p : null;
  if (p?.kind !== 'animal') return p;
  const home = animalHome(state, p.animalId);
  if (home) return home.id === p.habitatId ? p : { ...p, habitatId: home.id };
  return hasHabitat(state, p.habitatId) ? { kind: 'habitat', id: p.habitatId } : null;
}

/** The panel after another park took the place of this one: one about an object or an animal closes, as its id may be anything there. */
export const panelAfterReplace = (p: OpenPanel): OpenPanel => (p && ('id' in p || 'animalId' in p) ? null : p);

/**
 * The care ring menu (the habitat whose ring is open on the map, or null) after the game state changed: it closes with
 * its habitat.
 */
export const ringFollowState = (ring: number | null, state: GameState): number | null =>
  ring !== null && !hasHabitat(state, ring) ? null : ring;

/**
 * The care ring menu after a render: it closes when a panel opens (`panel` differs from `prevPanel`, the panel the ring
 * last saw, and is not null) and while build mode is on (`buildOn`). Closing a panel leaves it open, and so does a
 * store update that keeps the same panel object.
 */
export function ringAfter(ring: number | null, prevPanel: OpenPanel, panel: OpenPanel, buildOn: boolean): number | null {
  if (ring === null) return null;
  if (prevPanel !== panel && panel !== null) return null;
  return buildOn ? null : ring;
}

/**
 * What Escape closes: the care ring menu first (and nothing else, so an open panel stays for the next Escape), then a
 * map mode steps back, and in the default mode the open panel closes.
 */
export const escapeStep = (ring: number | null, mode: Mode): 'ring' | 'mode' | 'panel' =>
  ring !== null ? 'ring' : mode.kind !== 'none' ? 'mode' : 'panel';

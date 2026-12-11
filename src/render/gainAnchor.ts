import { footprint, type GameEvent, type GameState } from '../game';
import { MAIN_BUILDING_PROP, objectProp } from './objectProps';
import { propHeight } from './props';
import { MAIN_BUILDING_TILES, tilesCenter } from './tiles';

/** Gap between the top of what was collected, cared for or cleaned and where its gain starts to float up. */
export const GAIN_CLEARANCE = 0.3;
/** Height a gain starts from over a habitat or a path, which have no model of their own to stand on. */
export const FLAT_GAIN_HEIGHT = 0.8;

/** Where a gain floats up and what it shows: coins from a collection, XP from a care or a cleaning. */
export interface GainAnchor {
  pos: [number, number, number];
  kind: 'coins' | 'xp';
  amount: number;
}

/**
 * Where the gain of event `e` floats up in `state` (the state right after the command, in which the object still
 * stands): over the main building or the collected shop, over the cared-for habitat, over the cleaned path or bin.
 * Null for an event that brings no gain, or when its object is gone.
 */
export function gainAnchor(state: GameState, e: GameEvent): GainAnchor | null {
  if (e.type === 'collected' && e.target === 'main') {
    const [x, , z] = tilesCenter(MAIN_BUILDING_TILES);
    return { pos: [x, propHeight(MAIN_BUILDING_PROP) + GAIN_CLEARANCE, z], kind: 'coins', amount: e.coins };
  }
  const at =
    e.type === 'collected'
      ? { id: e.target, kind: 'coins' as const, amount: e.coins }
      : e.type === 'xpGained'
        ? { id: e.habitatId, kind: 'xp' as const, amount: e.amount }
        : e.type === 'cleaned'
          ? { id: e.id, kind: 'xp' as const, amount: e.xp }
          : null;
  const obj = at && state.objects.find((o) => o.id === at.id);
  if (!at || !obj) return null;
  const [x, , z] = tilesCenter(footprint(obj));
  const height = propHeight(objectProp(obj)) || FLAT_GAIN_HEIGHT;
  return { pos: [x, height + GAIN_CLEARANCE, z], kind: at.kind, amount: at.amount };
}

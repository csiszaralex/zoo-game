import { CARE_MIN_EMPTINESS, getSpecies } from '../data';
import type { Command } from './commands';
import { mainBuildingWaitMs, shopWaitMs } from './economy';
import { connectedObjectIds } from './grid';
import type { GameState } from './types';

/**
 * How long until a refused care or collect would work if the player only waited, in ms; null when waiting does not help
 * (an empty habitat, a shop off the path, a zoo without visitors) or for any other command. It answers "when?" for the
 * errors notNeeded and nothingToCollect; missing stock is not its business.
 */
export function waitMs(state: GameState, cmd: Command, now: number): number | null {
  if (cmd.type === 'care') {
    const h = state.objects.find((o) => o.id === cmd.habitatId);
    if (h?.kind !== 'habitat' || !h.animals[0]) return null;
    const readyAt = h.meters[cmd.care].lastFilledAt + CARE_MIN_EMPTINESS * getSpecies(h.animals[0].speciesId).drainMs[cmd.care];
    return Math.max(0, readyAt - now);
  }
  if (cmd.type === 'collect') {
    if (cmd.target === 'main') return mainBuildingWaitMs(state, now);
    const shop = state.objects.find((o) => o.id === cmd.target);
    return shop?.kind === 'shop' && connectedObjectIds(state).has(shop.id) ? shopWaitMs(shop, now) : null;
  }
  return null;
}

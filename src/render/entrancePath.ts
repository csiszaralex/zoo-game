import { ENTRANCE, getPath, type PathTypeId } from '../data';
import type { GameState } from '../game';

/**
 * The path type the entrance tile and the approach below it look like: the dearest type among the paths beside the
 * entrance (left, right and above it), so the way in matches the best path leading from it; dirt without any.
 */
export function entrancePathType(state: GameState): PathTypeId {
  let best: PathTypeId = 'dirt';
  for (const o of state.objects) {
    if (o.kind !== 'path' || Math.abs(o.x - ENTRANCE.x) + Math.abs(o.y - ENTRANCE.y) !== 1) continue;
    if (getPath(o.pathType).cost > getPath(best).cost) best = o.pathType;
  }
  return best;
}

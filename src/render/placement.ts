import { applyCommand, type Command, type GameState, type PlacedObject } from '../game';
import type { TileXY } from './tiles';

/** What the player is about to place: a path, or a catalog definition by id. */
export type Placement =
  | { kind: 'path'; size: 1 }
  | { kind: Exclude<PlacedObject['kind'], 'path'>; defId: string; size: number };

/** The place command a click on tile (x, y) sends in placement mode. */
export function placeCommand(placement: Placement, x: number, y: number): Command {
  return placement.kind === 'path'
    ? { type: 'place', kind: 'path', x, y }
    : { type: 'place', kind: placement.kind, defId: placement.defId, x, y };
}

/**
 * Whether placing at `tile` would succeed at time `at`: a dry run of the place command itself, so every
 * rule (grid, unlock level, coins) counts, exactly as on the click.
 */
export function placementAllowed(state: GameState, placement: Placement, tile: TileXY, at: number): boolean {
  return applyCommand(state, placeCommand(placement, tile.x, tile.y), at).ok;
}

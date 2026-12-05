import { applyCommand, objectSize, type Command, type GameState, type PlacedObject } from '../game';
import type { TileXY } from './tiles';

/**
 * What the player is about to place: a path, or a catalog definition by id. With `moveId` it is a placed object being
 * moved (move mode): the same ghost and click, but the command is `move`.
 */
export type Placement =
  | { kind: 'path'; size: 1 }
  | { kind: Exclude<PlacedObject['kind'], 'path'>; defId: string; size: number; moveId?: number };

/** The command a click on tile (x, y) sends in placement mode: place, or move for a placement with moveId. */
export function placeCommand(placement: Placement, x: number, y: number): Command {
  if (placement.kind === 'path') return { type: 'place', kind: 'path', x, y };
  if (placement.moveId !== undefined) return { type: 'move', id: placement.moveId, x, y };
  return { type: 'place', kind: placement.kind, defId: placement.defId, x, y };
}

/** The placement that moves `obj` to another tile, or null for a path (the move command refuses paths). */
export function movePlacement(obj: PlacedObject): Placement | null {
  if (obj.kind === 'path') return null;
  return { kind: obj.kind, defId: obj.defId, size: objectSize(obj), moveId: obj.id };
}

/**
 * Whether placing (or moving) at `tile` would succeed at time `at`: a dry run of the place command itself, so every
 * rule (grid, unlock level, coins) counts, exactly as on the click.
 */
export function placementAllowed(state: GameState, placement: Placement, tile: TileXY, at: number): boolean {
  return applyCommand(state, placeCommand(placement, tile.x, tile.y), at).ok;
}

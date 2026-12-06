import { applyCommand, objectSize, type Command, type GameState, type PlacedObject } from '../game';
import type { PathTypeId } from '../data';
import type { TileXY } from './tiles';

/**
 * What the player is about to place: a path, or a catalog definition by id. With `moveId` it is a placed object being
 * moved (move mode): the same ghost and click, but the command is `move`.
 */
export type Placement =
  | { kind: 'path'; defId: PathTypeId; size: 1 }
  | { kind: Exclude<PlacedObject['kind'], 'path'>; defId: string; size: number; moveId?: number };

/** The command a click on tile (x, y) sends in placement mode: place, or move for a placement with moveId. */
export function placeCommand(placement: Placement, x: number, y: number): Command {
  if (placement.kind === 'path') return { type: 'place', kind: 'path', defId: placement.defId, x, y };
  if (placement.moveId !== undefined) return { type: 'move', id: placement.moveId, x, y };
  return { type: 'place', kind: placement.kind, defId: placement.defId, x, y };
}

/** A placement that moves a placed object (moveId required), as move mode holds it. */
export type MovePlacement = Extract<Placement, { defId: string }> & { moveId: number };

/** The placement that moves `obj` to another tile, or null for a path (the move command refuses paths). */
export function movePlacement(obj: PlacedObject): MovePlacement | null {
  if (obj.kind === 'path') return null;
  return { kind: obj.kind, defId: obj.defId, size: objectSize(obj), moveId: obj.id };
}

/**
 * Whether placing (or moving) at `tile` would succeed at time `at`: a dry run of the command the click sends
 * (placeCommand), so every rule it checks counts, exactly as on the click: grid, unlock level and coins for a place,
 * the grid alone for a move.
 */
export function placementAllowed(state: GameState, placement: Placement, tile: TileXY, at: number): boolean {
  return applyCommand(state, placeCommand(placement, tile.x, tile.y), at).ok;
}

import { applyCommand, connectedObjectIds, objectSize, type Command, type CommandError, type GameState, type PlacedObject } from '../game';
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

/** Kinds that count only when connected to the entrance: habitats and decorations add attractiveness, shops earn. */
const NEEDS_CONNECTION: ReadonlySet<PlacedObject['kind']> = new Set(['habitat', 'shop', 'decor']);

/**
 * What a click at `tile` would do at time `at`: a dry run of the command it sends (placeCommand), so every rule it
 * checks counts, exactly as on the click (grid, unlock level and coins for a place, the grid alone for a move). Refused,
 * it carries the command's error; allowed, `unconnected` says that the habitat, shop or decoration would stand off the
 * paths reaching the entrance (connectedObjectIds), where it neither counts nor earns. A path is never flagged.
 */
export type PlacementVerdict = { ok: true; unconnected: boolean } | { ok: false; error: CommandError };

export function placementVerdict(state: GameState, placement: Placement, tile: TileXY, at: number): PlacementVerdict {
  const result = applyCommand(state, placeCommand(placement, tile.x, tile.y), at);
  if (!result.ok) return { ok: false, error: result.error };
  if (placement.kind === 'path' || !NEEDS_CONNECTION.has(placement.kind)) return { ok: true, unconnected: false };
  // A placed object gets the next id (place: newObject); a moved one keeps its own.
  const id = placement.moveId ?? state.nextId;
  return { ok: true, unconnected: !connectedObjectIds(result.state).has(id) };
}

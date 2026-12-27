import { applyCommand, attractivenessOf, connectedObjectIds, nextTurn, objectSize, type Command, type CommandError, type GameState, type PlacedObject, type QuarterTurn } from '../game';
import type { PathTypeId } from '../data';
import type { TileXY } from './tiles';

/**
 * What the player is about to place: a path, or a catalog definition by id. With `moveId` it is a placed object being
 * moved (move mode): the same ghost and click, but the command is `move`. `turn` is set for shops and decorations only.
 */
export type Placement =
  | { kind: 'path'; defId: PathTypeId; size: 1 }
  | { kind: Exclude<PlacedObject['kind'], 'path'>; defId: string; size: number; moveId?: number; turn?: QuarterTurn };

/** The command a click on tile (x, y) sends in placement mode: place, or move for a placement with moveId. */
export function placeCommand(placement: Placement, x: number, y: number): Command {
  if (placement.kind === 'path') return { type: 'place', kind: 'path', defId: placement.defId, x, y };
  if (placement.moveId !== undefined) return { type: 'move', id: placement.moveId, x, y };
  return { type: 'place', kind: placement.kind, defId: placement.defId, x, y, turn: placement.turn };
}

/** A placement that moves a placed object (moveId required), as move mode holds it. */
export type MovePlacement = Extract<Placement, { defId: string }> & { moveId: number };

/** The placement that moves `obj` to another tile, or null for a path (the move command refuses paths). */
export function movePlacement(obj: PlacedObject): MovePlacement | null {
  if (obj.kind === 'path') return null;
  const turn = obj.kind === 'shop' || obj.kind === 'decor' ? obj.turn : undefined;
  return { kind: obj.kind, defId: obj.defId, size: objectSize(obj), moveId: obj.id, turn };
}

/** Whether the player can turn what is being placed or moved: shops and decorations, as the turn command. */
export const canTurn = (p: Placement): boolean => p.kind === 'shop' || p.kind === 'decor';

/** The placement turned by 90 degrees, or the same one when it cannot be turned (canTurn). */
export function turnedPlacement(p: Placement): Placement {
  return p.kind === 'path' || !canTurn(p) ? p : { ...p, turn: nextTurn(p.turn) };
}

/** Kinds that count only when connected to the entrance: habitats and decorations add attractiveness, shops earn. */
const NEEDS_CONNECTION: ReadonlySet<PlacedObject['kind']> = new Set(['habitat', 'shop', 'decor']);

/**
 * What a click at `tile` would do at time `at`: a dry run of the command it sends (placeCommand), so every rule it
 * checks counts, exactly as on the click (grid, unlock level and coins for a place, the grid alone for a move). Refused,
 * it carries the command's error; allowed, `unconnected` says that the habitat, shop or decoration would stand off the
 * paths reaching the entrance (connectedObjectIds), where it neither counts nor earns. A path is never flagged. `repeat` is
 * set for a new decoration that would repeat others nearby: which one it would be (AttractivenessParts.rank), what it would
 * attract, and what it would `alone`. A moved one has none: it keeps its place in the order, so others may lose instead.
 */
export type PlacementVerdict =
  | { ok: true; unconnected: boolean; repeat?: { rank: number; attractiveness: number; alone: number } }
  | { ok: false; error: CommandError };

export function placementVerdict(state: GameState, placement: Placement, tile: TileXY, at: number): PlacementVerdict {
  const result = applyCommand(state, placeCommand(placement, tile.x, tile.y), at);
  if (!result.ok) return { ok: false, error: result.error };
  if (placement.kind === 'path' || !NEEDS_CONNECTION.has(placement.kind)) return { ok: true, unconnected: false };
  // A placed object gets the next id (place: newObject); a moved one keeps its own.
  const id = placement.moveId ?? state.nextId;
  const connected = connectedObjectIds(result.state);
  const verdict = { ok: true, unconnected: !connected.has(id) } as const;
  const obj = placement.moveId === undefined ? result.state.objects.find((o) => o.id === id) : undefined;
  if (obj?.kind !== 'decor') return verdict;
  const { rank, repeat, total } = attractivenessOf(result.state, obj, at, connected);
  // A bin attracts nothing, however many there are.
  return rank === 1 || total === 0 ? verdict : { ...verdict, repeat: { rank, attractiveness: total, alone: total / repeat } };
}

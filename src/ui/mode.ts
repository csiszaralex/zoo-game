import { BIN_ID } from '../data';
import { footprint, type Command, type GameState } from '../game';
import { movePlacement, type MovePlacement } from '../render/placement';
import type { ObjectClickTarget, Placement } from '../render/Scene';
import { objectAt } from '../render/highlight';
import type { TileXY } from '../render/tiles';

/**
 * What a click on the map does besides the defaults: place the picked item, sell the clicked object, or move one
 * (`placement` null until an object is picked, then the picked object's move placement). One value, so the modes
 * exclude each other.
 */
export type Mode =
  | { kind: 'none' }
  /** `anchor`: in path placement, the first end of the line the next click lays (Scene, pathLinePlan). */
  | { kind: 'place'; placement: Placement; anchor?: TileXY | null }
  | { kind: 'demolish' }
  | { kind: 'move'; placement: MovePlacement | null };

export const NO_MODE: Mode = { kind: 'none' };

/** The demolish button: enters demolish mode (leaving any other mode), or leaves it when it is on. */
export function toggleDemolish(mode: Mode): Mode {
  return mode.kind === 'demolish' ? NO_MODE : { kind: 'demolish' };
}

/** The move button: enters move mode with nothing picked (leaving any other mode), or leaves it when it is on. */
export function toggleMove(mode: Mode): Mode {
  return mode.kind === 'move' ? NO_MODE : { kind: 'move', placement: null };
}

/**
 * Whether a placement ends after one success: a habitat, a shop or the breeding centre is placed once (a second one
 * is a second pick in the build menu); decorations and paths repeat.
 */
export function placesOnce(p: Placement): boolean {
  return p.kind === 'habitat' || p.kind === 'shop' || p.kind === 'centre' || p.kind === 'storage';
}

/** The placement being made (in move mode the picked object's), or null when there is none. */
export function placementOf(mode: Mode): Placement | null {
  return mode.kind === 'place' || mode.kind === 'move' ? mode.placement : null;
}

/** What a click on an object picks in move mode: its move placement, or null for the main building and paths. */
export function moveTarget(target: ObjectClickTarget, state: GameState): MovePlacement | null {
  if (target === 'main') return null;
  const obj = state.objects.find((o) => o.id === target);
  return obj ? movePlacement(obj) : null;
}

/** The command a click on an object sends in demolish mode: sell it. The main building cannot be sold (null). */
export function demolishCommand(target: ObjectClickTarget): Command | null {
  return target === 'main' ? null : { type: 'sell', id: target };
}

/**
 * Whether tile (x, y) lies under the picked object's current footprint. Once an object is picked, objects stop taking
 * clicks (Scene), so a second tap on it reaches the ground: App treats it as dropping the pick instead of a move.
 */
export function isOnPicked(placement: MovePlacement, state: GameState, x: number, y: number): boolean {
  const obj = state.objects.find((o) => o.id === placement.moveId);
  return obj !== undefined && footprint(obj).some((t) => t.x === x && t.y === y);
}

/**
 * What a click on an object does outside the map modes: a shop or the main building collects, a habitat or the
 * breeding centre opens its panel, a littered path is cleaned and a bin with trash emptied, and any other path or
 * decoration closes the open panel, like a click on the bare ground.
 */
export function objectClickAction(
  target: ObjectClickTarget,
  state: GameState,
):
  | { type: 'collect' }
  | { type: 'open'; panel: { kind: 'habitat' | 'centre'; id: number } }
  | { type: 'clean' }
  | { type: 'empty' }
  | { type: 'close' } {
  if (target === 'main') return { type: 'collect' };
  const obj = state.objects.find((o) => o.id === target);
  if (obj?.kind === 'shop') return { type: 'collect' };
  if (obj?.kind === 'path' && obj.trash > 0) return { type: 'clean' };
  if (obj?.kind === 'decor' && obj.defId === BIN_ID && obj.fill > 0) return { type: 'empty' };
  if (obj?.kind === 'habitat' || obj?.kind === 'centre') return { type: 'open', panel: { kind: obj.kind, id: obj.id } };
  return { type: 'close' };
}

/**
 * Right click or Escape on the map: a path line's anchor is dropped first (so a separate line can be started), any
 * other mode is left.
 */
export function cancelStep(mode: Mode): Mode {
  if (mode.kind === 'place' && mode.anchor) return { ...mode, anchor: null };
  return NO_MODE;
}

/**
 * The command a click on tile `tile` sends in demolish mode: sell what stands there (objectAt, the same lookup the red
 * highlight uses, so the click always sells what is highlighted). Nothing on an empty tile or the main building.
 */
export function demolishAt(state: GameState, tile: TileXY): Command | null {
  const target = objectAt(state, tile);
  return target === null ? null : demolishCommand(target);
}

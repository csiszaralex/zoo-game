import { BIN_ID } from '../data';
import { connectedObjectIds, footprint, parkRules, pendingShop, type Command, type GameState } from '../game';
import { movePlacement, type MovePlacement } from '../render/placement';
import type { ObjectClickTarget, Placement } from '../render/Scene';
import { objectAt } from '../render/highlight';
import type { TileXY } from '../render/tiles';
import type { SweepTool } from './sweep';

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
  | { kind: 'move'; placement: MovePlacement | null }
  /** Outside build mode: a drag or click cares for, or tidies, what it touches (src/ui/sweep.ts). */
  | { kind: 'sweep'; tool: SweepTool };

export const NO_MODE: Mode = { kind: 'none' };

/** The tools of build mode, picked under the level badge: build (the build menu and placing), demolish, move. */
export type BuildTool = 'build' | 'demolish' | 'move';

/**
 * The build mode's tool in use, or null when build mode is off. Build mode is on while the build menu is open
 * (`menuOpen`) or a map mode runs, so it needs no state of its own.
 */
export function buildToolOf(mode: Mode, menuOpen: boolean): BuildTool | null {
  if (mode.kind === 'demolish') return 'demolish';
  if (mode.kind === 'move') return 'move';
  if (mode.kind === 'place' || menuOpen) return 'build';
  return null;
}

/** Picking a tool: build opens the build menu (no map mode), demolish and move start their map mode with no menu. */
export function chooseTool(tool: BuildTool): { mode: Mode; menu: boolean } {
  if (tool === 'demolish') return { mode: { kind: 'demolish' }, menu: false };
  if (tool === 'move') return { mode: { kind: 'move', placement: null }, menu: false };
  return { mode: NO_MODE, menu: true };
}

/**
 * Whether a placement ends after one success: a habitat, a shop, a centre or a storage building is placed once (a
 * second one is a second pick in the build menu) and so is a golden statue or a birthday cake (one of each); decorations and paths repeat.
 */
export function placesOnce(p: Placement): boolean {
  return p.kind === 'habitat' || p.kind === 'shop' || p.kind === 'centre' || p.kind === 'storage' || p.kind === 'trophy' || p.kind === 'birthday';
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
 * What a click on an object does at `at` outside the map modes: the main building collects, and so does a shop with
 * coins to collect; a shop without any, a habitat and the breeding centre open their panel, a golden statue opens its page in the animal book, a birthday cake the book, a littered path is cleaned and a bin with trash emptied, and any other path or
 * decoration closes the open panel, like a click on the bare ground.
 */
export function objectClickAction(
  target: ObjectClickTarget,
  state: GameState,
  at: number,
):
  | { type: 'collect' }
  | { type: 'open'; panel: { kind: 'habitat' | 'centre' | 'shop'; id: number } | { kind: 'album'; speciesId?: string } }
  | { type: 'clean' }
  | { type: 'empty' }
  | { type: 'close' } {
  if (target === 'main') return { type: 'collect' };
  const obj = state.objects.find((o) => o.id === target);
  if (obj?.kind === 'shop') {
    const pending = pendingShop(obj, connectedObjectIds(state).has(obj.id), at, parkRules(state));
    return pending > 0 ? { type: 'collect' } : { type: 'open', panel: { kind: 'shop', id: obj.id } };
  }
  if (obj?.kind === 'path' && obj.trash > 0) return { type: 'clean' };
  if (obj?.kind === 'decor' && obj.defId === BIN_ID && obj.fill > 0) return { type: 'empty' };
  if (obj?.kind === 'habitat' || obj?.kind === 'centre') return { type: 'open', panel: { kind: obj.kind, id: obj.id } };
  if (obj?.kind === 'trophy') return { type: 'open', panel: { kind: 'album', speciesId: obj.defId } };
  if (obj?.kind === 'birthday') return { type: 'open', panel: { kind: 'album' } };
  return { type: 'close' };
}

/** The command a click on `target` runs at `at` outside the map modes, or null when it runs none (it opens or closes a panel). */
export function clickCommand(target: ObjectClickTarget, state: GameState, at: number): Command | null {
  const { type } = objectClickAction(target, state, at);
  if (type === 'collect') return { type: 'collect', target };
  if (type === 'clean' && target !== 'main') return { type: 'cleanTrash', pathId: target };
  if (type === 'empty' && target !== 'main') return { type: 'emptyBin', binId: target };
  return null;
}

/**
 * Whether a click on `target` does something in `mode`, so the pointer shows a hand over it: without a mode when it
 * collects, opens or cleans (objectClickAction, not a mere close), in move mode before a pick when the object can be
 * moved (moveTarget). Objects take no clicks while placing, moving a picked object or demolishing (Scene).
 */
export function clickHasEffect(mode: Mode, target: ObjectClickTarget, state: GameState): boolean {
  // Any time will do: a shop's click collects or opens its panel, both an effect.
  if (mode.kind === 'none') return objectClickAction(target, state, 0).type !== 'close';
  if (mode.kind === 'move' && mode.placement === null) return moveTarget(target, state) !== null;
  return false;
}

/**
 * Right click or Escape on the map: a path line's anchor is dropped first (so a separate line can be started), placing
 * returns to the build menu (`menu`: build mode stays on), demolish and move leave build mode, a sweep tool is put away.
 */
export function stepBack(mode: Mode): { mode: Mode; menu: boolean } {
  if (mode.kind === 'place' && mode.anchor) return { mode: { ...mode, anchor: null }, menu: false };
  return { mode: NO_MODE, menu: mode.kind === 'place' };
}

/**
 * The command a click on tile `tile` sends in demolish mode: sell what stands there (objectAt, the same lookup the red
 * highlight uses, so the click always sells what is highlighted). Nothing on an empty tile or the main building.
 */
export function demolishAt(state: GameState, tile: TileXY): Command | null {
  const target = objectAt(state, tile);
  return target === null ? null : demolishCommand(target);
}

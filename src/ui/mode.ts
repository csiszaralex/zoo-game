import { footprint, type Command, type GameState } from '../game';
import { movePlacement } from '../render/placement';
import type { ObjectClickTarget, Placement } from '../render/Scene';

/**
 * What a click on the map does besides the defaults: place the picked item, sell the clicked object, or move one
 * (`placement` null until an object is picked, then the picked object's move placement). One value, so the modes
 * exclude each other.
 */
export type Mode =
  | { kind: 'none' }
  | { kind: 'place'; placement: Placement }
  | { kind: 'demolish' }
  | { kind: 'move'; placement: Placement | null };

export const NO_MODE: Mode = { kind: 'none' };

/** The demolish button: enters demolish mode (leaving placement mode), or leaves it when it is on. */
export function toggleDemolish(mode: Mode): Mode {
  return mode.kind === 'demolish' ? NO_MODE : { kind: 'demolish' };
}

/** The move button: enters move mode with nothing picked (leaving any other mode), or leaves it when it is on. */
export function toggleMove(mode: Mode): Mode {
  return mode.kind === 'move' ? NO_MODE : { kind: 'move', placement: null };
}

/** The placement being made (in move mode the picked object's), or null when there is none. */
export function placementOf(mode: Mode): Placement | null {
  return mode.kind === 'place' || mode.kind === 'move' ? mode.placement : null;
}

/** What a click on an object picks in move mode: its move placement, or null for the main building and paths. */
export function moveTarget(target: ObjectClickTarget, state: GameState): Placement | null {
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
export function isOnPicked(placement: Placement, state: GameState, x: number, y: number): boolean {
  if (placement.kind === 'path' || placement.moveId === undefined) return false;
  const obj = state.objects.find((o) => o.id === placement.moveId);
  return obj !== undefined && footprint(obj).some((t) => t.x === x && t.y === y);
}

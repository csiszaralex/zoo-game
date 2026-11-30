import type { Command } from '../game';
import type { ObjectClickTarget, Placement } from '../render/Scene';

/**
 * What a click on the map does besides the defaults: place the picked item, or sell the clicked object.
 * One value, so placement and demolish mode exclude each other.
 */
export type Mode = { kind: 'none' } | { kind: 'place'; placement: Placement } | { kind: 'demolish' };

export const NO_MODE: Mode = { kind: 'none' };

/** The demolish button: enters demolish mode (leaving placement mode), or leaves it when it is on. */
export function toggleDemolish(mode: Mode): Mode {
  return mode.kind === 'demolish' ? NO_MODE : { kind: 'demolish' };
}

/** The placement being made, or null outside placement mode. */
export function placementOf(mode: Mode): Placement | null {
  return mode.kind === 'place' ? mode.placement : null;
}

/** The command a click on an object sends in demolish mode: sell it. The main building cannot be sold (null). */
export function demolishCommand(target: ObjectClickTarget): Command | null {
  return target === 'main' ? null : { type: 'sell', id: target };
}

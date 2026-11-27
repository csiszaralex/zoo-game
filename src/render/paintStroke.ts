import { tileStepsBetween, type TileXY } from './tiles';

/**
 * A path-painting drag in progress. `last` is the tile the pointer was last on (null after it left the grid:
 * re-entry starts a fresh segment). `pending` is a touch stroke's first tile, not painted yet: a second
 * finger may still turn the gesture into a pinch or two-finger pan.
 */
export interface Stroke {
  pointerId: number;
  last: TileXY | null;
  pending: TileXY | null;
}

/** Pointer input relevant to painting. `tile` is null when the pointer is not over the grid. */
export type PaintInput =
  | { type: 'down'; pointerId: number; pointerType: string; button: number; tile: TileXY | null }
  | { type: 'move'; pointerId: number; tile: TileXY | null }
  | { type: 'up'; pointerId: number }
  | { type: 'cancel'; pointerId: number };

const same = (a: TileXY, b: TileXY) => a.x === b.x && a.y === b.y;

/**
 * Next stroke state and the tiles to paint now. A mouse paints its first tile on pointerdown; a touch
 * holds it pending until it moves into another tile or lifts, and a second pointer going down discards
 * the stroke, pending tile included.
 */
export function strokeStep(stroke: Stroke | null, input: PaintInput): { stroke: Stroke | null; paint: TileXY[] } {
  switch (input.type) {
    case 'down': {
      // The same pointerdown is reported by the ground and again by the window listener.
      if (stroke) return stroke.pointerId === input.pointerId ? { stroke, paint: [] } : { stroke: null, paint: [] };
      if (!input.tile || input.button !== 0) return { stroke: null, paint: [] };
      const tile = input.tile;
      if (input.pointerType === 'touch') return { stroke: { pointerId: input.pointerId, last: tile, pending: tile }, paint: [] };
      return { stroke: { pointerId: input.pointerId, last: tile, pending: null }, paint: [tile] };
    }
    case 'move': {
      if (!stroke || stroke.pointerId !== input.pointerId) return { stroke, paint: [] };
      const pending = stroke.pending ? [stroke.pending] : [];
      // Leaving the grid counts as a drag (the pending tile is painted) and breaks the segment.
      if (!input.tile) return { stroke: { ...stroke, last: null, pending: null }, paint: pending };
      if (!stroke.last) return { stroke: { ...stroke, last: input.tile }, paint: [input.tile] };
      if (same(stroke.last, input.tile)) return { stroke, paint: [] };
      return {
        stroke: { ...stroke, last: input.tile, pending: null },
        paint: [...pending, ...tileStepsBetween(stroke.last, input.tile)],
      };
    }
    case 'up':
      if (!stroke || stroke.pointerId !== input.pointerId) return { stroke, paint: [] };
      return { stroke: null, paint: stroke.pending ? [stroke.pending] : [] };
    case 'cancel':
      if (!stroke || stroke.pointerId !== input.pointerId) return { stroke, paint: [] };
      return { stroke: null, paint: [] };
  }
}

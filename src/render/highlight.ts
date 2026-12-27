import { create } from 'zustand';
import { footprint, objectSize, type GameState } from '../game';
import { mainBuildingAt } from './mainBuilding';
import type { TileXY } from './tiles';

/**
 * How a highlight reads: `point` (the UI points at it, e.g. a move target under the pointer) or `demolish` (a click
 * in demolish mode would sell it).
 */
export type HighlightTone = 'point' | 'demolish';

/** The placed object the UI points at, drawn lit up on the map (ObjectHighlight), and how. */
export const useHighlightStore = create<{ id: number | null; tone: HighlightTone }>()(() => ({ id: null, tone: 'point' }));

export function setHighlight(id: number | null, tone: HighlightTone = 'point'): void {
  useHighlightStore.setState({ id, tone });
}

/**
 * What stands on `tile`: the main building on its tiles ('main'), else a placed object whose footprint covers it, a
 * decoration on a path (the bench) before the path under it (a click sells the bench first), or null.
 */
export function objectAt(state: GameState, tile: TileXY): number | 'main' | null {
  return objectsAt(state, tile)[0] ?? null;
}

/** Everything that stands on `tile`, in the order of objectAt: a path comes after what stands on it. */
export function objectsAt(state: GameState, tile: TileXY): (number | 'main')[] {
  if (mainBuildingAt(state.level).tiles.some((t) => t.x === tile.x && t.y === tile.y)) return ['main'];
  const here = state.objects.filter((o) => footprint(o).some((f) => f.x === tile.x && f.y === tile.y));
  return [...here.filter((o) => o.kind !== 'path'), ...here.filter((o) => o.kind === 'path')].map((o) => o.id);
}

/** Footprint of object `id` (corner tile and size); null when nothing is highlighted (null id) or the object is gone. */
export function highlightedFootprint(state: GameState, id: number | null): { x: number; y: number; size: number } | null {
  const obj = id === null ? undefined : state.objects.find((o) => o.id === id);
  return obj ? { x: obj.x, y: obj.y, size: objectSize(obj) } : null;
}

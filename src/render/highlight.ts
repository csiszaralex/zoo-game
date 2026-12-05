import { create } from 'zustand';
import { objectSize, type GameState } from '../game';

/** The placed object the UI points at (e.g. a move target under the pointer), drawn lit up on the map (ObjectHighlight). */
export const useHighlightStore = create<{ id: number | null }>()(() => ({ id: null }));

export function setHighlight(id: number | null): void {
  useHighlightStore.setState({ id });
}

/** Footprint of object `id` (corner tile and size); null when nothing is highlighted (null id) or the object is gone. */
export function highlightedFootprint(state: GameState, id: number | null): { x: number; y: number; size: number } | null {
  const obj = id === null ? undefined : state.objects.find((o) => o.id === id);
  return obj ? { x: obj.x, y: obj.y, size: objectSize(obj) } : null;
}

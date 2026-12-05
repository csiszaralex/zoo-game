import type { PropPlacement } from './PropInstances';

/**
 * A box a click hits in place of a piece whose model is not drawn (its file is still loading or failed to load,
 * PropGroups): standing on the piece's position, square to the grid (rotY is ignored, so a turned decoration's box
 * stays on its tiles), `clickSize` wide (x), tall and deep (z).
 */
export interface ClickBox<T> {
  piece: T;
  /** The box's center in world coordinates: half its height above the piece's position. */
  center: [number, number, number];
  size: readonly [number, number, number];
}

/** The click boxes of the pieces that have a `clickSize`, in piece order; a piece without one gets no box. */
export function clickBoxes<T extends PropPlacement>(pieces: readonly T[]): ClickBox<T>[] {
  const boxes: ClickBox<T>[] = [];
  for (const piece of pieces) {
    const size = piece.clickSize;
    if (!size) continue;
    const [x, y, z] = piece.pos;
    boxes.push({ piece, center: [x, y + size[1] / 2, z], size });
  }
  return boxes;
}

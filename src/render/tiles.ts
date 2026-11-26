import { ENTRANCE, GRID_SIZE } from '../data';

export interface TileXY {
  x: number;
  y: number;
}

/** World position of a tile's center on the ground plane (1 tile = 1 world unit, grid centered on the origin). */
export function tileCenter(x: number, y: number): [number, number, number] {
  return [x - GRID_SIZE / 2 + 0.5, 0, y - GRID_SIZE / 2 + 0.5];
}

/** Inverse of tileCenter on the ground plane: the tile containing world point (wx, wz), or null outside the grid. */
export function worldToTile(wx: number, wz: number): TileXY | null {
  const x = Math.floor(wx + GRID_SIZE / 2);
  const y = Math.floor(wz + GRID_SIZE / 2);
  if (x < 0 || y < 0 || x >= GRID_SIZE || y >= GRID_SIZE) return null;
  return { x, y };
}

/** World center of a set of tiles (e.g. a footprint), the mean of their tile centers. */
export function tilesCenter(tiles: readonly TileXY[]): [number, number, number] {
  if (tiles.length === 0) throw new Error('tilesCenter needs at least one tile');
  let sx = 0;
  let sz = 0;
  for (const t of tiles) {
    const [cx, , cz] = tileCenter(t.x, t.y);
    sx += cx;
    sz += cz;
  }
  return [sx / tiles.length, 0, sz / tiles.length];
}

/** Width (x) and depth (z) of a set of tiles (e.g. a footprint) in world units. */
export function extent(tiles: readonly TileXY[]): [number, number] {
  const xs = tiles.map((t) => t.x);
  const ys = tiles.map((t) => t.y);
  return [Math.max(...xs) - Math.min(...xs) + 1, Math.max(...ys) - Math.min(...ys) + 1];
}

/** A habitat fence stands this far inside the footprint edge (world units). */
export const FENCE_INSET = 0.06;

/** Height of a path tile's top above the ground; things standing on a path (benches, visitors) start here. */
export const PATH_HEIGHT = 0.04;

/**
 * Tiles of the main building: just beyond the bottom grid edge (row GRID_SIZE), right of the entrance,
 * so it never covers a playable tile. Render-only layout; the game logic has no main building position.
 */
export const MAIN_BUILDING_TILES: readonly TileXY[] = [
  { x: ENTRANCE.x + 2, y: GRID_SIZE },
  { x: ENTRANCE.x + 3, y: GRID_SIZE },
];

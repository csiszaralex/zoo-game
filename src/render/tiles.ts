import { ALL_AREAS, GRID_SIZE, getArea, type AreaId } from '../data';
import { onLand } from '../game';

export interface TileXY {
  x: number;
  y: number;
}

/** Half the grid's side (world units): the grid spans -GRID_HALF..GRID_HALF on x and z, centered on the origin. */
export const GRID_HALF = GRID_SIZE / 2;

/** The most tiles a zoo can have: the plot and every area. */
export const MAX_LAND_TILES = GRID_SIZE * GRID_SIZE + ALL_AREAS.reduce((sum, a) => sum + a.width * a.height, 0);

/** The tiles of the zoo that owns `areas`, the plot's first. */
export function landTiles(areas: readonly AreaId[]): TileXY[] {
  const tiles: TileXY[] = [];
  for (const r of [{ x: 0, y: 0, width: GRID_SIZE, height: GRID_SIZE }, ...areas.map(getArea)]) {
    for (let y = r.y; y < r.y + r.height; y++) for (let x = r.x; x < r.x + r.width; x++) tiles.push({ x, y });
  }
  return tiles;
}

/** An axis-aligned rectangle on the ground. */
export interface GroundRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** An area's ground (world units). */
export function areaRect(id: AreaId): GroundRect {
  const { x, y, width, height } = getArea(id);
  return { minX: x - GRID_HALF, maxX: x + width - GRID_HALF, minZ: y - GRID_HALF, maxZ: y + height - GRID_HALF };
}

/** World position of a tile's center on the ground plane (1 tile = 1 world unit, grid centered on the origin). */
export function tileCenter(x: number, y: number): [number, number, number] {
  return [x - GRID_HALF + 0.5, 0, y - GRID_HALF + 0.5];
}

/** The tile of the apron (row GRID_SIZE, just beyond the grid) or the forecourt below it at world (wx, wz): worldToTile knows no such tile. */
export function apronTile(wx: number, wz: number): TileXY {
  return { x: Math.floor(wx + GRID_HALF), y: Math.max(GRID_SIZE, Math.floor(wz + GRID_HALF)) };
}

/** Inverse of tileCenter on the ground plane: the tile containing world point (wx, wz), or null outside the plot and the `areas` bought. */
export function worldToTile(wx: number, wz: number, areas: AreaId[] = []): TileXY | null {
  const x = Math.floor(wx + GRID_HALF);
  const y = Math.floor(wz + GRID_HALF);
  return onLand(areas, x, y) ? { x, y } : null;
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

/** Half a tile's side (a tile is 1 world unit): the distance from a tile's center to its edge. */
export const TILE_HALF = 0.5;

/** A habitat fence stands this far inside the footprint edge (world units). */
export const FENCE_INSET = 0.06;

/** Height of a path tile's top above the ground; things standing on a path (benches, visitors) start here. */
export const PATH_HEIGHT = 0.04;

/**
 * Height of a curb's top above the ground: it rises this little above a path tile, and the road's curbs as much above
 * the concrete, which is as high as a path tile (entranceLayout ROAD_TOP). The path curbs (pathCurbs) and the road's
 * (entranceGeometry curbGeometry) both end here.
 */
export const CURB_TOP = PATH_HEIGHT + 0.03;

/**
 * Depth (z, world units) of the apron: the one non-playable row just beyond the grid's bottom edge (row GRID_SIZE), with
 * the entrance approach and the small first main building (Ground, MAIN_BUILDING_STAGES).
 */
export const APRON_DEPTH = 1;

/** The first row of the forecourt: the ground below the apron that the forest and the parking lot leave to the main building. */
export const FORECOURT_ROW = GRID_SIZE + APRON_DEPTH;
/** How many rows deep the forecourt is. */
export const FORECOURT_DEPTH = 3;

/** The tiles, in the plot or not, that the ground rectangle `r` reaches into. */
export function tilesIn(r: GroundRect): TileXY[] {
  const cells = (min: number, max: number) => {
    const first = Math.floor(min + GRID_HALF + 1e-6);
    return Array.from({ length: Math.ceil(max + GRID_HALF - 1e-6) - first }, (_, i) => first + i);
  };
  return cells(r.minZ, r.maxZ).flatMap((y) => cells(r.minX, r.maxX).map((x) => ({ x, y })));
}

/**
 * Edge-connected tiles from `from` to `to` along the straight line between them, without `from` and with
 * `to`. Fills the gaps a fast drag leaves between two pointermove samples, so a painted path stays connected.
 */
export function tileStepsBetween(from: TileXY, to: TileXY): TileXY[] {
  const dx = Math.abs(to.x - from.x);
  const dy = Math.abs(to.y - from.y);
  const sx = Math.sign(to.x - from.x);
  const sy = Math.sign(to.y - from.y);
  const steps: TileXY[] = [];
  let { x, y } = from;
  // Step along the axis whose next tile border the line crosses first (a division by 0 is Infinity: never that axis).
  for (let ix = 0, iy = 0; ix < dx || iy < dy; ) {
    if ((0.5 + ix) / dx < (0.5 + iy) / dy) {
      x += sx;
      ix++;
    } else {
      y += sy;
      iy++;
    }
    steps.push({ x, y });
  }
  return steps;
}

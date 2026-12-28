import { ALL_AREAS, ENTRANCE, GRID_SIZE, LANDSCAPE_SIZE, getArea, type AreaDef, getCentre, getDecoration, getHabitat, getShop, getStorage } from '../data';
import type { GameState, PlacedObject } from './types';

export type GridError = 'outOfBounds' | 'occupied' | 'entranceBlocked' | 'needsPath' | 'landscape';

interface Tile {
  x: number;
  y: number;
}

/** Map/Set key of a tile. */
export const tileKey = (x: number, y: number): string => `${x},${y}`;

/** The four neighbour directions of a tile, as [dx, dy]. */
export const NEIGHBOUR_DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** What a footprint is computed from: a path, or a catalog object with its definition id. */
export type FootprintSource =
  | { kind: 'path'; x: number; y: number }
  | { kind: Exclude<PlacedObject['kind'], 'path'>; defId: string; x: number; y: number };

/** Edge length of an object's square footprint: its definition's size (as `place` uses it); a path is one tile. */
export function sizeOf(o: FootprintSource): number {
  switch (o.kind) {
    case 'path':
      return 1;
    case 'habitat':
      return getHabitat(o.defId).size;
    case 'shop':
      return getShop(o.defId).size;
    case 'decor':
      return getDecoration(o.defId).size;
    case 'centre':
      return getCentre(o.defId).size;
    case 'storage':
      return getStorage(o.defId).size;
    case 'trophy':
    case 'birthday':
      return 1;
  }
}

function tilesOf(x: number, y: number, size: number): Tile[] {
  const tiles: Tile[] = [];
  for (let dy = 0; dy < size; dy++) {
    for (let dx = 0; dx < size; dx++) tiles.push({ x: x + dx, y: y + dy });
  }
  return tiles;
}

export function footprint(o: FootprintSource): Tile[] {
  return tilesOf(o.x, o.y, sizeOf(o));
}

/** Tiles from the footprint of `a` to that of `b`, a diagonal step counting as one: 1 side by side or corner to corner. */
export function tileDistance(a: FootprintSource, b: FootprintSource): number {
  const gap = (from: number, fromSize: number, to: number, toSize: number): number => Math.max(0, to - (from + fromSize - 1), from - (to + toSize - 1));
  return Math.max(gap(a.x, sizeOf(a), b.x, sizeOf(b)), gap(a.y, sizeOf(a), b.y, sizeOf(b)));
}

const inArea = (a: AreaDef, x: number, y: number): boolean => x >= a.x && y >= a.y && x < a.x + a.width && y < a.y + a.height;

/** Whether tile (x, y) belongs to the player: on the plot or in an area bought beside it. */
export function onLand(areas: GameState['areas'], x: number, y: number): boolean {
  return (x >= 0 && y >= 0 && x < GRID_SIZE && y < GRID_SIZE) || areas.some((id) => inArea(getArea(id), x, y));
}

const LANDSCAPE_TILES: ReadonlySet<string> = new Set(
  ALL_AREAS.flatMap((a) => a.landscape.flatMap((f) => tilesOf(f.x, f.y, LANDSCAPE_SIZE))).map((t) => tileKey(t.x, t.y)),
);

/** Whether a landscape feature of an area (bought or not) stands on tile (x, y). */
export const onLandscape = (x: number, y: number): boolean => LANDSCAPE_TILES.has(tileKey(x, y));

/** Whether `o` stands side by side with a landscape feature. It can only where the area is bought: a feature is a tile away from the plot. */
export function besideLandscape(o: FootprintSource): boolean {
  return footprint(o).some((t) => NEIGHBOUR_DIRS.some(([dx, dy]) => onLandscape(t.x + dx, t.y + dy)));
}

function isPathOnlyDecor(o: PlacedObject): boolean {
  return o.kind === 'decor' && getDecoration(o.defId).pathOnly;
}

export function canPlace(
  state: GameState,
  kind: PlacedObject['kind'],
  size: number,
  x: number,
  y: number,
  ignoreId?: number,
  opts?: { pathOnly?: boolean },
): GridError | null {
  const tiles = tilesOf(x, y, size);
  if (tiles.some((t) => !onLand(state.areas, t.x, t.y))) return 'outOfBounds';
  if (tiles.some((t) => t.x === ENTRANCE.x && t.y === ENTRANCE.y)) return 'entranceBlocked';
  if (tiles.some((t) => onLandscape(t.x, t.y))) return 'landscape';

  const others = state.objects.filter((o) => o.id !== ignoreId);
  const at = (t: Tile): PlacedObject[] =>
    others.filter((o) => footprint(o).some((f) => f.x === t.x && f.y === t.y));

  if (kind === 'decor' && opts?.pathOnly) {
    const here = at(tiles[0] as Tile);
    if (!here.some((o) => o.kind === 'path')) return 'needsPath';
    if (here.some((o) => o.kind !== 'path')) return 'occupied';
    return null;
  }
  if (tiles.some((t) => at(t).length > 0)) return 'occupied';
  return null;
}

/**
 * `compute` worked out once per list of objects. A state is never changed in place (every command returns a new one), so
 * the answer stays right for its list; one step of the game asks the same several times.
 */
export function perObjects<T>(compute: (objects: readonly PlacedObject[]) => T): (state: Pick<GameState, 'objects'>) => T {
  const known = new WeakMap<readonly PlacedObject[], { value: T }>();
  return ({ objects }) => {
    let entry = known.get(objects);
    if (!entry) known.set(objects, (entry = { value: compute(objects) }));
    return entry.value;
  };
}

/** The objects a path leads to from the entrance, the paths themselves included. */
export const connectedObjectIds = perObjects((objects): ReadonlySet<number> => {
  const pathTiles = new Map<string, number>();
  for (const o of objects) if (o.kind === 'path') pathTiles.set(tileKey(o.x, o.y), o.id);

  const reachable = new Set<string>();
  const queue: Tile[] = [{ x: ENTRANCE.x, y: ENTRANCE.y }];
  reachable.add(tileKey(ENTRANCE.x, ENTRANCE.y));
  for (let t = queue.shift(); t; t = queue.shift()) {
    for (const [dx, dy] of NEIGHBOUR_DIRS) {
      const k = tileKey(t.x + dx, t.y + dy);
      if (pathTiles.has(k) && !reachable.has(k)) {
        reachable.add(k);
        queue.push({ x: t.x + dx, y: t.y + dy });
      }
    }
  }

  const result = new Set<number>();
  for (const o of objects) {
    if (o.kind === 'path') {
      if (reachable.has(tileKey(o.x, o.y))) result.add(o.id);
    } else if (isPathOnlyDecor(o)) {
      if (reachable.has(tileKey(o.x, o.y))) result.add(o.id);
    } else {
      const touches = footprint(o).some((f) =>
        NEIGHBOUR_DIRS.some(([dx, dy]) => reachable.has(tileKey(f.x + dx, f.y + dy))),
      );
      if (touches) result.add(o.id);
    }
  }
  return result;
});

/**
 * How many habitats, shops and decorations would lose their path to the entrance if object `id` were gone: what the
 * demolish bar warns about. Paths are not counted, they earn nothing themselves.
 */
export function detachedBy(state: Pick<GameState, 'objects'>, id: number): number {
  if (state.objects.find((o) => o.id === id)?.kind !== 'path') return 0;
  const before = connectedObjectIds(state);
  const after = connectedObjectIds({ objects: state.objects.filter((o) => o.id !== id) });
  return state.objects.filter(
    (o) => (o.kind === 'habitat' || o.kind === 'shop' || o.kind === 'decor') && before.has(o.id) && !after.has(o.id),
  ).length;
}

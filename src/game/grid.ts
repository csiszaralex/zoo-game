import { ENTRANCE, GRID_SIZE, getDecoration } from '../data';
import type { GameState, PlacedObject } from './types';

export type GridError = 'outOfBounds' | 'occupied' | 'entranceBlocked' | 'needsPath';

interface Tile {
  x: number;
  y: number;
}

const HABITAT_SIZE = 2;

const key = (x: number, y: number): string => `${x},${y}`;

function sizeOf(kind: PlacedObject['kind']): number {
  return kind === 'habitat' ? HABITAT_SIZE : 1;
}

function tilesOf(x: number, y: number, size: number): Tile[] {
  const tiles: Tile[] = [];
  for (let dy = 0; dy < size; dy++) {
    for (let dx = 0; dx < size; dx++) tiles.push({ x: x + dx, y: y + dy });
  }
  return tiles;
}

export function footprint(o: { kind: PlacedObject['kind']; x: number; y: number }): Tile[] {
  return tilesOf(o.x, o.y, sizeOf(o.kind));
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
  if (tiles.some((t) => t.x < 0 || t.y < 0 || t.x >= GRID_SIZE || t.y >= GRID_SIZE)) {
    return 'outOfBounds';
  }
  if (tiles.some((t) => t.x === ENTRANCE.x && t.y === ENTRANCE.y)) return 'entranceBlocked';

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

export function connectedObjectIds(state: Pick<GameState, 'objects'>): Set<number> {
  const pathTiles = new Map<string, number>();
  for (const o of state.objects) if (o.kind === 'path') pathTiles.set(key(o.x, o.y), o.id);

  const reachable = new Set<string>();
  const queue: Tile[] = [{ x: ENTRANCE.x, y: ENTRANCE.y }];
  reachable.add(key(ENTRANCE.x, ENTRANCE.y));
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const;
  for (let t = queue.shift(); t; t = queue.shift()) {
    for (const [dx, dy] of dirs) {
      const k = key(t.x + dx, t.y + dy);
      if (pathTiles.has(k) && !reachable.has(k)) {
        reachable.add(k);
        queue.push({ x: t.x + dx, y: t.y + dy });
      }
    }
  }

  const result = new Set<number>();
  for (const o of state.objects) {
    if (o.kind === 'path') {
      if (reachable.has(key(o.x, o.y))) result.add(o.id);
    } else if (isPathOnlyDecor(o)) {
      if (reachable.has(key(o.x, o.y))) result.add(o.id);
    } else {
      const touches = footprint(o).some((f) =>
        dirs.some(([dx, dy]) => reachable.has(key(f.x + dx, f.y + dy))),
      );
      if (touches) result.add(o.id);
    }
  }
  return result;
}

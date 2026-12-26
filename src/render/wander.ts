import { ENTRANCE } from '../data';
import { NEIGHBOUR_DIRS, tileKey, type PlacedObject } from '../game';
import type { Rand } from './random';
import type { TileXY } from './tiles';

// Pure helpers behind the animal and visitor motion (render only: they never touch the game state,
// so Math.random is fine here; only src/game must be deterministic).

/** Animals keep their origin at least this far inside the fence (world units), however small they are. */
export const ANIMAL_FENCE_MARGIN = 0.3;

/**
 * How far inside the fence an animal's origin stays: half its body length, so a nose or tail pointing
 * at the fence ends at the fence at most (the origin sits roughly mid-body), and never less than
 * ANIMAL_FENCE_MARGIN.
 */
export function animalFenceInset(bodyLength: number): number {
  return Math.max(ANIMAL_FENCE_MARGIN, bodyLength / 2);
}

/** Half-size of the area an animal's origin may use, given the fence's half-size around the habitat center. */
export function animalArea(fenceHalfW: number, fenceHalfD: number, bodyLength: number): [number, number] {
  const inset = animalFenceInset(bodyLength);
  return [Math.max(0, fenceHalfW - inset), Math.max(0, fenceHalfD - inset)];
}

/** Uniform random point in the rectangle [-halfW, halfW] x [-halfD, halfD]; a negative half-size counts as 0. */
export function randomPointInArea(halfW: number, halfD: number, rand: Rand = Math.random): [number, number] {
  const w = Math.max(0, halfW);
  const d = Math.max(0, halfD);
  return [(rand() * 2 - 1) * w, (rand() * 2 - 1) * d];
}

/** Heading (radians) turned from `current` toward `target` by at most `maxStep`, the short way round. */
export function turnToward(current: number, target: number, maxStep: number): number {
  let diff = (target - current) % (2 * Math.PI);
  if (diff > Math.PI) diff -= 2 * Math.PI;
  if (diff < -Math.PI) diff += 2 * Math.PI;
  if (Math.abs(diff) <= maxStep) return current + diff;
  return current + Math.sign(diff) * maxStep;
}

/** Hard cap on visitor figures, so a big zoo does not flood the paths (and bounds the instanced meshes). */
export const MAX_VISITORS = 60;
/** The visitors per hour of a park that shows MAX_VISITORS. */
export const FULL_PARK_VISITORS = 8000;
/** Below this many visitors per hour the figures grow about evenly with them, above it slower and slower. */
const EVEN_VISITORS = 100;

/**
 * Number of visitor figures to show for a visitorsPerHour value: on a logarithmic scale, so a park that keeps growing
 * keeps getting busier from its first visitors to FULL_PARK_VISITORS.
 */
export function visitorFigureCount(visitorsPerHour: number): number {
  const share = Math.log1p(visitorsPerHour / EVEN_VISITORS) / Math.log1p(FULL_PARK_VISITORS / EVEN_VISITORS);
  return Math.min(MAX_VISITORS, Math.round(MAX_VISITORS * share));
}

// Step sizes of the R2 low-discrepancy sequence: 1/g and 1/g^2, where g = 1.32471795... is the plastic number.
const R2_A1 = 0.7548776662466927;
const R2_A2 = 0.5698402909980532;

/**
 * Fixed lateral offset of the visitor with this index, each axis in [-max, max). Successive indices fill
 * the square evenly (R2 sequence), so visitors sharing a tile stand apart instead of on top of each other.
 */
export function spreadOffset(index: number, max: number): [number, number] {
  const u = (0.5 + R2_A1 * index) % 1;
  const v = (0.5 + R2_A2 * index) % 1;
  return [(u * 2 - 1) * max, (v * 2 - 1) * max];
}

/**
 * Tiles visitors may walk on: the connected path tiles plus the entrance tile. Empty when no path is
 * connected, so the entrance alone never shows visitors.
 */
export function walkableTiles(objects: readonly PlacedObject[], connected: ReadonlySet<number>): TileXY[] {
  const tiles: TileXY[] = [];
  for (const o of objects) if (o.kind === 'path' && connected.has(o.id)) tiles.push({ x: o.x, y: o.y });
  if (tiles.length === 0) return tiles;
  tiles.push({ x: ENTRANCE.x, y: ENTRANCE.y });
  return tiles;
}

/** Where visitors walk in: the entrance, which walkableTiles always lists with the paths (or the first tile). */
export function entranceTile(tiles: readonly TileXY[]): TileXY {
  const entrance = tiles.find((t) => t.x === ENTRANCE.x && t.y === ENTRANCE.y) ?? tiles[0];
  if (!entrance) throw new Error('entranceTile needs at least one tile');
  return entrance;
}

/** The 4-neighbours of `t` whose key is in `keys`. */
export function pathNeighbours(t: TileXY, keys: ReadonlySet<string>): TileXY[] {
  const out: TileXY[] = [];
  for (const [dx, dy] of NEIGHBOUR_DIRS) if (keys.has(tileKey(t.x + dx, t.y + dy))) out.push({ x: t.x + dx, y: t.y + dy });
  return out;
}

/**
 * Next tile of a random walk standing on `current`, having come from `prev`: a random neighbour other than
 * `prev`, or `prev` itself at a dead end, or `current` when it has no walkable neighbour at all.
 */
export function nextTile(prev: TileXY, current: TileXY, keys: ReadonlySet<string>, rand: Rand = Math.random): TileXY {
  const all = pathNeighbours(current, keys);
  const forward = all.filter((t) => t.x !== prev.x || t.y !== prev.y);
  const choices = forward.length > 0 ? forward : all;
  return choices[Math.floor(rand() * choices.length)] ?? current;
}

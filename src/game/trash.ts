import {
  AREA_VISITORS,
  BIN_CAPACITY,
  BIN_ID,
  BIN_RADIUS,
  HOUR_MS,
  TRASH_MAX_PER_TILE,
  TRASH_SHOP_RADIUS,
  TRASH_SHOP_WEIGHT,
  TRASH_SLOWDOWN,
  TRASH_VISITORS_PER_PIECE,
  getPath,
} from '../data';
import { groundTrash, visitorsPerHour } from './economy';
import { connectedObjectIds, footprint } from './grid';
import { drawRandom } from './random';
import type { DecorObj, GameState, PathObj, PlacedObject } from './types';

// Trash (spec "Szemét"): every TRASH_VISITORS_PER_PIECE visitors drop a piece on a connected path tile, more often near
// shops and less on gravel or fancy paving; each piece on the ground stretches the time to the next one TRASH_SLOWDOWN
// times (trashIntervalMs). A bin that is not full catches the pieces dropped within BIN_RADIUS of it;
// a tile holds TRASH_MAX_PER_TILE pieces, and a piece falling on a full one is lost. advanceTime drops the pieces
// (GameState.trashAt).

const chebyshev = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/**
 * Time between two pieces of trash at `at`, or null without visitors (`attr`: see visitorsPerHour): one piece per
 * TRASH_VISITORS_PER_PIECE visitors (AREA_VISITORS more of them for every area bought), stretched TRASH_SLOWDOWN times by
 * each piece on the ground (groundTrash).
 */
export function trashIntervalMs(state: GameState, at: number, attr?: number): number | null {
  const visitors = visitorsPerHour(state, at, attr);
  const perPiece = TRASH_VISITORS_PER_PIECE * (1 + AREA_VISITORS * state.areas.length);
  return visitors > 0 ? ((HOUR_MS * perPiece) / visitors) * TRASH_SLOWDOWN ** groundTrash(state) : null;
}

/** The connected path tiles (in object order) and the connected bins with room left. */
function trashPlaces(state: GameState): { paths: PathObj[]; bins: DecorObj[] } {
  const connected = connectedObjectIds(state);
  const paths: PathObj[] = [];
  const bins: DecorObj[] = [];
  for (const o of state.objects) {
    if (!connected.has(o.id)) continue;
    if (o.kind === 'path') paths.push(o);
    else if (o.kind === 'decor' && o.defId === BIN_ID && o.fill < BIN_CAPACITY) bins.push(o);
  }
  return { paths, bins };
}

/** The bin with room that catches a piece dropped on `tile`: the nearest within BIN_RADIUS, the smaller id on a tie. */
function catchingBin(bins: readonly DecorObj[], tile: PathObj): DecorObj | undefined {
  let best: DecorObj | undefined;
  for (const b of bins) {
    const d = chebyshev(b, tile);
    if (d > BIN_RADIUS) continue;
    const bestD = best ? chebyshev(best, tile) : Infinity;
    if (d < bestD || (d === bestD && b.id < best!.id)) best = b;
  }
  return best;
}

/** Whether no connected path tile can take another piece: each one is full and no bin with room is near it. */
export function trashSaturated(state: GameState): boolean {
  const { paths, bins } = trashPlaces(state);
  return paths.every((p) => p.trash >= TRASH_MAX_PER_TILE && !catchingBin(bins, p));
}

/**
 * One piece of trash, dropped on a connected path tile chosen with one random draw: weight 1, or TRASH_SHOP_WEIGHT
 * within TRASH_SHOP_RADIUS of a connected shop. Only the first trashFactor part of the chosen tile's share drops a
 * piece, so a gravel tile gets half the pieces of a dirt one and a park paved with gravel half the trash (spec "fele
 * annyi szemét keletkezik rajta"). The piece goes into the catching bin, else onto the tile, else (a full tile) it is
 * lost.
 */
export function dropTrash(state: GameState): GameState {
  const connected = connectedObjectIds(state);
  const { paths, bins } = trashPlaces(state);
  if (paths.length === 0) return state;
  const shopTiles = state.objects.filter((o) => o.kind === 'shop' && connected.has(o.id)).flatMap((o) => footprint(o));
  const weights = paths.map((p) => {
    const nearShop = shopTiles.some((t) => chebyshev(t, p) <= TRASH_SHOP_RADIUS);
    return nearShop ? TRASH_SHOP_WEIGHT : 1;
  });
  const total = weights.reduce((sum, w) => sum + w, 0);
  const draw = drawRandom(state);
  let left = draw.value * total;
  let index = weights.findIndex((w) => (left -= w) < 0);
  if (index < 0) index = paths.length - 1;
  const tile = paths[index]!;
  // `left + weight` is how far into the tile's share the draw fell.
  const into = left + weights[index]!;
  if (into >= weights[index]! * getPath(tile.pathType).trashFactor) return draw.state;
  const bin = catchingBin(bins, tile);
  const put = (changed: PlacedObject): GameState => ({
    ...draw.state,
    objects: draw.state.objects.map((o) => (o.id === changed.id ? changed : o)),
  });
  if (bin) return put({ ...bin, fill: bin.fill + 1 });
  if (tile.trash < TRASH_MAX_PER_TILE) return put({ ...tile, trash: tile.trash + 1 });
  return draw.state;
}

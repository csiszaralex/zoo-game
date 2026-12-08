import { getPath, type PathTypeId } from '../data';
import { canPlace, type GameState } from '../game';
import type { TileXY } from './tiles';

/**
 * The tiles of a path from `from` to `to`, both included: straight along a row or a column, otherwise one turn, along
 * the start row first and then along the end column.
 */
export function pathLine(from: TileXY, to: TileXY): TileXY[] {
  const tiles: TileXY[] = [];
  const stepX = Math.sign(to.x - from.x);
  for (let x = from.x; x !== to.x; x += stepX) tiles.push({ x, y: from.y });
  const stepY = Math.sign(to.y - from.y);
  for (let y = from.y; y !== to.y; y += stepY) tiles.push({ x: to.x, y });
  tiles.push({ x: to.x, y: to.y });
  return tiles;
}

/**
 * Whether a line or a drag of `type` leaves the path on tile `t` as it is: a path of the same type, or of a dearer
 * one. Lines and drags only replace upwards, so starting a side path on a dearer main path does not downgrade the
 * junction; a downgrade takes demolishing first.
 */
export function keepsPath(state: GameState, t: TileXY, type: PathTypeId): boolean {
  const cost = getPath(type).cost;
  return state.objects.some(
    (o) => o.kind === 'path' && o.x === t.x && o.y === t.y && (o.pathType === type || getPath(o.pathType).cost > cost),
  );
}

const isPath = (state: GameState, t: TileXY) => state.objects.some((o) => o.kind === 'path' && o.x === t.x && o.y === t.y);

/**
 * What laying the line of `type` from `from` to `to` would do: the tiles it places (`tiles`, priced in `cost`), the
 * tiles it cannot place (`blocked`, e.g. under a habitat). Tiles whose path stays (keepsPath: the same type or a dearer
 * one) are neither placed nor paid for; a cheaper path is replaced at the full price (spec "Út útra").
 */
export function pathLinePlan(
  state: GameState,
  from: TileXY,
  to: TileXY,
  type: PathTypeId,
): { tiles: TileXY[]; blocked: TileXY[]; cost: number } {
  const tiles: TileXY[] = [];
  const blocked: TileXY[] = [];
  for (const t of pathLine(from, to)) {
    if (keepsPath(state, t, type)) continue;
    if (!isPath(state, t) && canPlace(state, 'path', 1, t.x, t.y)) blocked.push(t);
    else tiles.push(t);
  }
  return { tiles, blocked, cost: tiles.length * getPath(type).cost };
}

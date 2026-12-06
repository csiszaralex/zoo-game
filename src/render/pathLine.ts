import { PATH_COST } from '../data';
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

const isPath = (state: GameState, t: TileXY) => state.objects.some((o) => o.kind === 'path' && o.x === t.x && o.y === t.y);

/**
 * What laying the line from `from` to `to` would do: the tiles it places (`tiles`, priced in `cost`), the tiles it
 * cannot place (`blocked`, e.g. under a habitat). Tiles that are already path are neither placed nor paid for.
 */
export function pathLinePlan(state: GameState, from: TileXY, to: TileXY): { tiles: TileXY[]; blocked: TileXY[]; cost: number } {
  const tiles: TileXY[] = [];
  const blocked: TileXY[] = [];
  for (const t of pathLine(from, to)) {
    if (isPath(state, t)) continue;
    if (canPlace(state, 'path', 1, t.x, t.y)) blocked.push(t);
    else tiles.push(t);
  }
  return { tiles, blocked, cost: tiles.length * PATH_COST };
}

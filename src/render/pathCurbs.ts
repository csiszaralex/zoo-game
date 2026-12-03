import { ENTRANCE } from '../data';
import { PATH_HEIGHT, TILE_HALF, tileCenter, type TileXY } from './tiles';

/** Width of the curb along a path's edge, inside the path tile. */
export const CURB_WIDTH = 0.07;
/** Height of a curb's top above the ground; the path's top is PATH_HEIGHT. */
export const CURB_HEIGHT = PATH_HEIGHT + 0.03;

/** A curb as a unit box: its center and its size (x, y, z). */
export interface CurbPiece {
  pos: [number, number, number];
  scale: [number, number, number];
}

const SIDES: readonly { dx: number; dy: number }[] = [
  { dx: -1, dy: 0 },
  { dx: 1, dy: 0 },
  { dx: 0, dy: -1 },
  { dx: 0, dy: 1 },
];

/**
 * A curb along every side of a path tile whose neighbour is not a path, so the curbs outline the path network. The
 * entrance tile counts as a path (Ground draws it as one), so a path leading into it has no curb across its end.
 */
export function pathCurbs(paths: readonly TileXY[]): CurbPiece[] {
  const key = (x: number, y: number) => `${x},${y}`;
  const isPath = new Set([...paths.map((p) => key(p.x, p.y)), key(ENTRANCE.x, ENTRANCE.y)]);
  const curbs: CurbPiece[] = [];
  for (const p of paths) {
    const [cx, , cz] = tileCenter(p.x, p.y);
    for (const { dx, dy } of SIDES) {
      if (isPath.has(key(p.x + dx, p.y + dy))) continue;
      const off = TILE_HALF - CURB_WIDTH / 2;
      curbs.push({
        pos: [cx + dx * off, CURB_HEIGHT / 2, cz + dy * off],
        scale: dx !== 0 ? [CURB_WIDTH, CURB_HEIGHT, 1] : [1, CURB_HEIGHT, CURB_WIDTH],
      });
    }
  }
  return curbs;
}

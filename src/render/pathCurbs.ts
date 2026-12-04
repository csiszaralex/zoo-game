import { ENTRANCE } from '../data';
import { CURB_TOP, TILE_HALF, tileCenter, type TileXY } from './tiles';

/** Width of the curb along a path's edge, inside the path tile; it rises from the ground to CURB_TOP. */
export const PATH_CURB_WIDTH = 0.07;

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
      const off = TILE_HALF - PATH_CURB_WIDTH / 2;
      curbs.push({
        pos: [cx + dx * off, CURB_TOP / 2, cz + dy * off],
        scale: dx !== 0 ? [PATH_CURB_WIDTH, CURB_TOP, 1] : [1, CURB_TOP, PATH_CURB_WIDTH],
      });
    }
  }
  return curbs;
}

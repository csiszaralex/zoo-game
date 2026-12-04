import { describe, expect, it } from 'vitest';
import { ENTRANCE } from '../data';
import { PATH_CURB_WIDTH, pathCurbs } from './pathCurbs';
import { tileCenter } from './tiles';

describe('pathCurbs', () => {
  it('curbs a lone path tile on all four sides, inside the tile', () => {
    const curbs = pathCurbs([{ x: 3, y: 3 }]);
    expect(curbs).toHaveLength(4);
    const [cx, , cz] = tileCenter(3, 3);
    for (const c of curbs) {
      expect(Math.abs(c.pos[0] - cx) + c.scale[0] / 2).toBeLessThanOrEqual(0.5 + 1e-9);
      expect(Math.abs(c.pos[2] - cz) + c.scale[2] / 2).toBeLessThanOrEqual(0.5 + 1e-9);
      expect(Math.min(c.scale[0], c.scale[2])).toBe(PATH_CURB_WIDTH);
    }
  });

  it('leaves out the sides between two path tiles', () => {
    expect(pathCurbs([{ x: 3, y: 3 }, { x: 4, y: 3 }])).toHaveLength(6);
  });

  it('counts the entrance tile as a path', () => {
    expect(pathCurbs([{ x: ENTRANCE.x, y: ENTRANCE.y - 1 }])).toHaveLength(3);
  });
});

import { describe, expect, it } from 'vitest';
import { ALL_AREAS, AREA_IDS, ENTRANCE, GRID_SIZE, getArea } from '.';

describe('areas', () => {
  it('has every id once, in the order they unlock, each dearer than the one before', () => {
    expect(ALL_AREAS.map((a) => a.id)).toEqual([...AREA_IDS]);
    for (let i = 1; i < ALL_AREAS.length; i++) {
      expect(ALL_AREAS[i]!.unlockLevel).toBeGreaterThan(ALL_AREAS[i - 1]!.unlockLevel);
      expect(ALL_AREAS[i]!.cost).toBeGreaterThan(ALL_AREAS[i - 1]!.cost);
    }
  });

  it('lies beside the plot, along a whole edge, and none on the entrance side', () => {
    for (const { id, x, y, width, height } of ALL_AREAS) {
      const [right, bottom] = [x + width, y + height];
      const beside = (right === 0 || x === GRID_SIZE) && y === 0 && height === GRID_SIZE;
      const behind = bottom === 0 && x === 0 && width === GRID_SIZE;
      expect(beside || behind, id).toBe(true);
      expect(bottom, id).toBeLessThanOrEqual(ENTRANCE.y + 1);
    }
  });

  it('getArea finds each by its id', () => {
    for (const id of AREA_IDS) expect(getArea(id).id).toBe(id);
  });
});

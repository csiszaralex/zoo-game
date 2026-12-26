import { describe, expect, it } from 'vitest';
import { ENTRANCE } from '../data';
import { footprint, tileKey, type PlacedObject } from '../game';
import { testPath } from '../game/testAnimal';
import { FENCE_INSET, extent } from './tiles';
import { MODELS } from './models';
import {
  ANIMAL_FENCE_MARGIN,
  FULL_PARK_VISITORS,
  MAX_VISITORS,
  animalArea,
  animalFenceInset,
  entranceTile,
  nextTile,
  pathNeighbours,
  randomPointInArea,
  spreadOffset,
  turnToward,
  visitorFigureCount,
  walkableTiles,
} from './wander';

/** Deterministic stand-in for Math.random that cycles through the given values. */
function seq(...values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length] ?? 0;
}

describe('randomPointInArea', () => {
  it('stays inside the rectangle, corners included', () => {
    for (const r of [0, 0.25, 0.5, 0.999999]) {
      const [x, z] = randomPointInArea(0.74, 0.5, seq(r));
      expect(Math.abs(x)).toBeLessThanOrEqual(0.74);
      expect(Math.abs(z)).toBeLessThanOrEqual(0.5);
    }
    expect(randomPointInArea(0.74, 0.5, seq(0))).toEqual([-0.74, -0.5]);
  });

  it('collapses to the center when the margin eats the whole area', () => {
    const [x, z] = randomPointInArea(-0.1, -0.3, seq(0.9));
    expect(x).toBeCloseTo(0);
    expect(z).toBeCloseTo(0);
  });
});

describe('animalArea', () => {
  // Fence half-size of a habitat, computed the way HabitatView does it.
  const [habitatWidth] = extent(footprint({ kind: 'habitat', defId: 'meadow', x: 0, y: 0 }));
  const FENCE_HALF = habitatWidth / 2 - FENCE_INSET;

  it('insets by half the body length, but at least ANIMAL_FENCE_MARGIN', () => {
    expect(animalFenceInset(0.9)).toBeCloseTo(0.45);
    expect(animalFenceInset(0.2)).toBe(ANIMAL_FENCE_MARGIN);
  });

  it('keeps every target point of every model at least its inset from the fence', () => {
    for (const [key, m] of Object.entries(MODELS)) {
      const inset = animalFenceInset(m.length);
      expect(inset, key).toBeGreaterThanOrEqual(ANIMAL_FENCE_MARGIN);
      expect(inset, key).toBeGreaterThanOrEqual(m.length / 2);
      const [hw, hd] = animalArea(FENCE_HALF, FENCE_HALF, m.length);
      for (const r of [0, 0.3, 0.5, 0.999999]) {
        const [x, z] = randomPointInArea(hw, hd, seq(r));
        expect(FENCE_HALF - Math.abs(x), key).toBeGreaterThanOrEqual(inset - 1e-9);
        expect(FENCE_HALF - Math.abs(z), key).toBeGreaterThanOrEqual(inset - 1e-9);
      }
    }
  });

  it('collapses to the center when the animal is too big for the fence', () => {
    expect(animalArea(0.3, 0.3, 2)).toEqual([0, 0]);
  });
});

describe('turnToward', () => {
  it('reaches the target when it is within one step', () => {
    expect(turnToward(0, 0.1, 0.5)).toBeCloseTo(0.1);
  });

  it('turns by at most maxStep', () => {
    expect(turnToward(0, 2, 0.5)).toBeCloseTo(0.5);
    expect(turnToward(0, -2, 0.5)).toBeCloseTo(-0.5);
  });

  it('takes the short way round across the +-pi seam', () => {
    // From 3 rad to -3 rad is 0.28 rad forward, not 6 rad back.
    expect(turnToward(3, -3, 0.1)).toBeCloseTo(3.1);
  });
});

describe('visitorFigureCount', () => {
  it('shows somebody for the first animals already, and nobody in a park without visitors', () => {
    expect(visitorFigureCount(0)).toBe(0);
    expect(visitorFigureCount(10)).toBe(1);
    expect(visitorFigureCount(50)).toBe(6);
  });

  it('keeps growing visibly through the whole game', () => {
    // The reference player's visitors per hour at levels 7, 10, 14, 20, 30 and 40 (buildLevelStressSave).
    expect([169, 389, 1069, 2765, 3666, 4070].map(visitorFigureCount)).toEqual([14, 22, 34, 46, 50, 51]);
  });

  it('reaches MAX_VISITORS at FULL_PARK_VISITORS and stays there', () => {
    expect(visitorFigureCount(FULL_PARK_VISITORS)).toBe(MAX_VISITORS);
    expect(visitorFigureCount(20_000)).toBe(MAX_VISITORS);
  });
});

describe('spreadOffset', () => {
  it('stays within +-max and gives the first visitors clearly different offsets', () => {
    const offsets = Array.from({ length: 40 }, (_, i) => spreadOffset(i, 0.3));
    for (const [x, z] of offsets) {
      expect(Math.abs(x)).toBeLessThanOrEqual(0.3);
      expect(Math.abs(z)).toBeLessThanOrEqual(0.3);
    }
    // Any 6 visitors in a row (a typical clump on one tile) are at least 0.1 apart from each other.
    for (let i = 0; i + 6 <= offsets.length; i++) {
      const group = offsets.slice(i, i + 6);
      for (let a = 0; a < group.length; a++) {
        for (let b = a + 1; b < group.length; b++) {
          const [ax = 0, az = 0] = group[a] ?? [];
          const [bx = 0, bz = 0] = group[b] ?? [];
          expect(Math.hypot(ax - bx, az - bz)).toBeGreaterThan(0.1);
        }
      }
    }
  });
});

describe('walkableTiles', () => {
  const path = (id: number, x: number, y: number): PlacedObject => testPath(id, x, y);

  it('is empty without a connected path, even though the entrance exists', () => {
    expect(walkableTiles([path(1, 0, 0)], new Set())).toEqual([]);
  });

  it('keeps only connected paths and adds the entrance', () => {
    const tiles = walkableTiles([path(1, ENTRANCE.x, ENTRANCE.y - 1), path(2, 0, 0)], new Set([1]));
    expect(tiles).toEqual([
      { x: ENTRANCE.x, y: ENTRANCE.y - 1 },
      { x: ENTRANCE.x, y: ENTRANCE.y },
    ]);
  });
});

describe('pathNeighbours / nextTile', () => {
  // An L: (1,1) - (2,1) - (2,2)
  const keys = new Set([tileKey(1, 1), tileKey(2, 1), tileKey(2, 2)]);

  it('finds only 4-neighbours that are walkable', () => {
    expect(pathNeighbours({ x: 2, y: 1 }, keys)).toEqual(
      expect.arrayContaining([
        { x: 1, y: 1 },
        { x: 2, y: 2 },
      ]),
    );
    expect(pathNeighbours({ x: 2, y: 1 }, keys)).toHaveLength(2);
    // (2,2) and (1,1) are diagonal: not neighbours.
    expect(pathNeighbours({ x: 1, y: 1 }, keys)).toEqual([{ x: 2, y: 1 }]);
  });

  it('does not turn back unless at a dead end', () => {
    for (const r of [0, 0.5, 0.99]) expect(nextTile({ x: 1, y: 1 }, { x: 2, y: 1 }, keys, seq(r))).toEqual({ x: 2, y: 2 });
    expect(nextTile({ x: 2, y: 1 }, { x: 2, y: 2 }, keys, seq(0.5))).toEqual({ x: 2, y: 1 });
  });

  it('stays put on an isolated tile', () => {
    expect(nextTile({ x: 9, y: 9 }, { x: 9, y: 9 }, new Set([tileKey(9, 9)]))).toEqual({ x: 9, y: 9 });
  });
});

describe('entranceTile', () => {
  it('is the entrance itself, where new visitors walk in', () => {
    const tiles = walkableTiles([testPath(1, ENTRANCE.x, ENTRANCE.y - 1)], new Set([1]));
    expect(entranceTile(tiles)).toEqual({ x: ENTRANCE.x, y: ENTRANCE.y });
  });
});

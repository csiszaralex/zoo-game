import { describe, expect, it } from 'vitest';
import { getPath } from '../data';
import { createNewGame, type GameState } from '../game';
import { testHabitat, testPath } from '../game/testAnimal';
import { pathLine, pathLinePlan } from './pathLine';

const xy = (tiles: { x: number; y: number }[]) => tiles.map((t) => [t.x, t.y]);

describe('pathLine', () => {
  it('is straight along a row or a column, ends included', () => {
    expect(xy(pathLine({ x: 1, y: 2 }, { x: 4, y: 2 }))).toEqual([[1, 2], [2, 2], [3, 2], [4, 2]]);
    expect(xy(pathLine({ x: 3, y: 5 }, { x: 3, y: 2 }))).toEqual([[3, 5], [3, 4], [3, 3], [3, 2]]);
  });

  it('turns once otherwise: along the start row first, the corner listed once', () => {
    expect(xy(pathLine({ x: 1, y: 1 }, { x: 3, y: 3 }))).toEqual([[1, 1], [2, 1], [3, 1], [3, 2], [3, 3]]);
  });

  it('is one tile from a tile to itself', () => {
    expect(xy(pathLine({ x: 2, y: 2 }, { x: 2, y: 2 }))).toEqual([[2, 2]]);
  });
});

describe('pathLinePlan', () => {
  it('skips the tiles that are already path (free), marks the ones it cannot place, prices the rest', () => {
    const state: GameState = {
      ...createNewGame(0, 'p1', 1),
      objects: [testHabitat(1, [], { x: 4, y: 0 }), testPath(2, 1, 0)],
    };
    const plan = pathLinePlan(state, { x: 0, y: 0 }, { x: 6, y: 0 }, 'dirt');
    expect(xy(plan.tiles)).toEqual([[0, 0], [2, 0], [3, 0], [6, 0]]);
    expect(xy(plan.blocked)).toEqual([[4, 0], [5, 0]]);
    expect(plan.cost).toBe(4 * getPath('dirt').cost);
  });

  it('a line over existing dirt prices only the tiles of another type', () => {
    const state: GameState = {
      ...createNewGame(0, 'p1', 1),
      objects: [testPath(1, 1, 0, 'dirt'), testPath(2, 2, 0, 'stone')],
    };
    const plan = pathLinePlan(state, { x: 0, y: 0 }, { x: 3, y: 0 }, 'stone');
    expect(xy(plan.tiles)).toEqual([[0, 0], [1, 0], [3, 0]]);
    expect(plan.cost).toBe(3 * getPath('stone').cost);
  });

  it('a dirt line from a stone tile leaves the stone tile, a stone line over dirt replaces it', () => {
    const state: GameState = { ...createNewGame(0, 'p1', 1), objects: [testPath(1, 0, 0, 'stone'), testPath(2, 2, 0, 'dirt')] };
    const dirt = pathLinePlan(state, { x: 0, y: 0 }, { x: 3, y: 0 }, 'dirt');
    expect(xy(dirt.tiles)).toEqual([[1, 0], [3, 0]]);
    expect(dirt.cost).toBe(2 * getPath('dirt').cost);
    expect(xy(pathLinePlan(state, { x: 0, y: 0 }, { x: 2, y: 0 }, 'stone').tiles)).toEqual([[1, 0], [2, 0]]);
  });
});

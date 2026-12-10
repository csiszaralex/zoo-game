import { describe, expect, it } from 'vitest';
import { ENTRANCE } from '../data';
import { createNewGame, type GameState } from '../game';
import { testPath } from '../game/testAnimal';
import { entrancePathType } from './entrancePath';

const withPaths = (...paths: ReturnType<typeof testPath>[]): GameState => ({ ...createNewGame(0, 'p1', 1), objects: paths });

describe('entrancePathType', () => {
  it('is dirt with no path at the entrance', () => {
    expect(entrancePathType(withPaths())).toBe('dirt');
  });

  it('is the dearest type of the paths beside the entrance', () => {
    const s = withPaths(
      testPath(1, ENTRANCE.x - 1, ENTRANCE.y, 'gravel'),
      testPath(2, ENTRANCE.x, ENTRANCE.y - 1, 'fancy'),
      testPath(3, ENTRANCE.x + 1, ENTRANCE.y, 'stone'),
    );
    expect(entrancePathType(s)).toBe('fancy');
  });

  it('ignores paths that do not touch the entrance', () => {
    expect(entrancePathType(withPaths(testPath(1, ENTRANCE.x, ENTRANCE.y - 2, 'fancy')))).toBe('dirt');
  });
});

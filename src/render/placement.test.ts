import { describe, expect, it } from 'vitest';
import { PATH_COST, getHabitat } from '../data';
import { createNewGame, type GameState } from '../game';
import { placeCommand, placementAllowed, type Placement } from './placement';

const T0 = 1_000_000;
const meadow: Placement = { kind: 'habitat', defId: 'meadow', size: 2 };
const path: Placement = { kind: 'path', size: 1 };

function zoo(coins: number): GameState {
  return { ...createNewGame(T0, 'p1', 1), coins };
}

describe('placeCommand', () => {
  it('builds the place command of a path and of a definition', () => {
    expect(placeCommand(path, 3, 4)).toEqual({ type: 'place', kind: 'path', x: 3, y: 4 });
    expect(placeCommand(meadow, 3, 4)).toEqual({ type: 'place', kind: 'habitat', defId: 'meadow', x: 3, y: 4 });
  });
});

describe('placementAllowed', () => {
  it('is true on a free tile the player can afford', () => {
    expect(placementAllowed(zoo(getHabitat('meadow').cost), meadow, { x: 2, y: 2 }, T0)).toBe(true);
    expect(placementAllowed(zoo(PATH_COST), path, { x: 2, y: 2 }, T0)).toBe(true);
  });

  it('is false on a free tile when the coins are short (the grid alone would allow it)', () => {
    expect(placementAllowed(zoo(getHabitat('meadow').cost - 1), meadow, { x: 2, y: 2 }, T0)).toBe(false);
    expect(placementAllowed(zoo(PATH_COST - 1), path, { x: 2, y: 2 }, T0)).toBe(false);
  });

  it('is false for a definition above the player level', () => {
    const forest: Placement = { kind: 'habitat', defId: 'forest', size: 2 };
    expect(placementAllowed(zoo(1_000_000), forest, { x: 2, y: 2 }, T0)).toBe(false);
  });

  it('is false on an occupied tile', () => {
    const state: GameState = { ...zoo(1000), objects: [{ id: 1, kind: 'path', x: 2, y: 2 }], nextId: 2 };
    expect(placementAllowed(state, path, { x: 2, y: 2 }, T0)).toBe(false);
  });
});

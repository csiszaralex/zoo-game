import { describe, expect, it } from 'vitest';
import { getHabitat, getPath } from '../data';
import { applyCommand, createNewGame, type GameState } from '../game';
import { testPath } from '../game/testAnimal';
import { movePlacement, placeCommand, placementAllowed, type Placement } from './placement';

const DIRT = getPath('dirt');

const T0 = 1_000_000;
const meadow: Placement = { kind: 'habitat', defId: 'meadow', size: 2 };
const path: Placement = { kind: 'path', defId: 'dirt', size: 1 };

function zoo(coins: number): GameState {
  return { ...createNewGame(T0, 'p1', 1), coins };
}

describe('placeCommand', () => {
  it('builds the place command of a path and of a definition', () => {
    expect(placeCommand(path, 3, 4)).toEqual({ type: 'place', kind: 'path', defId: 'dirt', x: 3, y: 4 });
    expect(placeCommand(meadow, 3, 4)).toEqual({ type: 'place', kind: 'habitat', defId: 'meadow', x: 3, y: 4 });
  });
});

describe('placementAllowed', () => {
  it('is true on a free tile the player can afford', () => {
    expect(placementAllowed(zoo(getHabitat('meadow').cost), meadow, { x: 2, y: 2 }, T0)).toBe(true);
    expect(placementAllowed(zoo(DIRT.cost), path, { x: 2, y: 2 }, T0)).toBe(true);
  });

  it('is false on a free tile when the coins are short (the grid alone would allow it)', () => {
    expect(placementAllowed(zoo(getHabitat('meadow').cost - 1), meadow, { x: 2, y: 2 }, T0)).toBe(false);
    expect(placementAllowed(zoo(DIRT.cost - 1), path, { x: 2, y: 2 }, T0)).toBe(false);
  });

  it('is false for a definition above the player level', () => {
    const forest: Placement = { kind: 'habitat', defId: 'forest', size: 2 };
    expect(placementAllowed(zoo(1_000_000), forest, { x: 2, y: 2 }, T0)).toBe(false);
  });

  it('is false on an occupied tile', () => {
    const state: GameState = { ...zoo(1000), objects: [testPath(1, 2, 2)], nextId: 2 };
    expect(placementAllowed(state, path, { x: 2, y: 2 }, T0)).toBe(false);
  });

  it('is true over a path of another type (it replaces it), false over the same type', () => {
    const gravel: Placement = { kind: 'path', defId: 'gravel', size: 1 };
    const state: GameState = { ...zoo(1000), level: 5, objects: [testPath(1, 2, 2)], nextId: 2 };
    expect(placementAllowed(state, gravel, { x: 2, y: 2 }, T0)).toBe(true);
    expect(placementAllowed({ ...state, objects: [testPath(1, 2, 2, 'gravel')] }, gravel, { x: 2, y: 2 }, T0)).toBe(false);
  });
});

describe('move placement', () => {
  it('a placement with moveId sends the move command', () => {
    expect(placeCommand({ ...meadow, moveId: 7 }, 3, 4)).toEqual({ type: 'move', id: 7, x: 3, y: 4 });
  });

  it('is built from a placed object; a path cannot move', () => {
    expect(movePlacement(testPath(3, 1, 1))).toBeNull();
    const placed = applyCommand(zoo(1000), { type: 'place', kind: 'habitat', defId: 'meadow', x: 2, y: 2 }, T0);
    if (!placed.ok) throw new Error(placed.error);
    const habitat = placed.state.objects[0]!;
    expect(movePlacement(habitat)).toEqual({ kind: 'habitat', defId: 'meadow', size: 2, moveId: habitat.id });
  });

  it('allows a one-tile shift that overlaps the old footprint, refuses a bench off the path', () => {
    let s = zoo(10_000);
    s = { ...s, level: 3 };
    const steps = [
      { type: 'place', kind: 'habitat', defId: 'meadow', x: 2, y: 2 },
      { type: 'place', kind: 'path', x: 8, y: 8 },
      { type: 'place', kind: 'decor', defId: 'bench', x: 8, y: 8 },
    ] as const;
    for (const cmd of steps) {
      const r = applyCommand(s, cmd, T0);
      if (!r.ok) throw new Error(r.error);
      s = r.state;
    }
    const [habitat, , bench] = s.objects;
    expect(placementAllowed(s, movePlacement(habitat!)!, { x: 3, y: 2 }, T0)).toBe(true);
    expect(placementAllowed(s, movePlacement(bench!)!, { x: 9, y: 8 }, T0)).toBe(false);
    expect(applyCommand(s, placeCommand(movePlacement(bench!)!, 9, 8), T0)).toEqual({ ok: false, error: 'needsPath' });
  });
});

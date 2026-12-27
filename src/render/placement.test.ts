import { describe, expect, it } from 'vitest';
import { getHabitat, getPath } from '../data';
import { applyCommand, createNewGame, type GameState } from '../game';
import { testPath } from '../game/testAnimal';
import { movePlacement, placeCommand, placementVerdict, turnedPlacement, type Placement } from './placement';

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

describe('turnedPlacement', () => {
  it('turns a shop or a decoration by a quarter, and the place command carries it', () => {
    const rock: Placement = { kind: 'decor', defId: 'rock', size: 1 };
    const twice = turnedPlacement(turnedPlacement(rock));
    expect(placeCommand(twice, 3, 4)).toMatchObject({ kind: 'decor', defId: 'rock', turn: 2 });
    expect(turnedPlacement({ ...rock, turn: 3 })).toEqual({ ...rock, turn: 0 });
  });

  it('leaves a habitat and a path as they are', () => {
    expect(turnedPlacement(meadow)).toBe(meadow);
    expect(turnedPlacement(path)).toBe(path);
  });
});

describe('placementVerdict', () => {
  it('is true on a free tile the player can afford', () => {
    expect(placementVerdict(zoo(getHabitat('meadow').cost), meadow, { x: 2, y: 2 }, T0).ok).toBe(true);
    expect(placementVerdict(zoo(DIRT.cost), path, { x: 2, y: 2 }, T0).ok).toBe(true);
  });

  it('is false on a free tile when the coins are short (the grid alone would allow it)', () => {
    expect(placementVerdict(zoo(getHabitat('meadow').cost - 1), meadow, { x: 2, y: 2 }, T0).ok).toBe(false);
    expect(placementVerdict(zoo(DIRT.cost - 1), path, { x: 2, y: 2 }, T0).ok).toBe(false);
  });

  it('is false for a definition above the player level', () => {
    const forest: Placement = { kind: 'habitat', defId: 'forest', size: 2 };
    expect(placementVerdict(zoo(1_000_000), forest, { x: 2, y: 2 }, T0).ok).toBe(false);
  });

  it('is false on an occupied tile', () => {
    const state: GameState = { ...zoo(1000), objects: [testPath(1, 2, 2)], nextId: 2 };
    expect(placementVerdict(state, path, { x: 2, y: 2 }, T0).ok).toBe(false);
  });

  it('is true over a path of another type (it replaces it), false over the same type', () => {
    const gravel: Placement = { kind: 'path', defId: 'gravel', size: 1 };
    const state: GameState = { ...zoo(1000), level: 5, objects: [testPath(1, 2, 2)], nextId: 2 };
    expect(placementVerdict(state, gravel, { x: 2, y: 2 }, T0).ok).toBe(true);
    expect(placementVerdict({ ...state, objects: [testPath(1, 2, 2, 'gravel')] }, gravel, { x: 2, y: 2 }, T0).ok).toBe(false);
  });
});

describe('placementVerdict reasons', () => {
  it('names why a placement is refused, with the error the click would get', () => {
    const forest: Placement = { kind: 'habitat', defId: 'forest', size: 2 };
    expect(placementVerdict(zoo(0), meadow, { x: 2, y: 2 }, T0)).toEqual({ ok: false, error: 'notEnoughCoins' });
    expect(placementVerdict(zoo(1_000_000), forest, { x: 2, y: 2 }, T0)).toEqual({ ok: false, error: 'locked' });
  });

  it('flags a habitat, shop or decoration that would stand off the path network', () => {
    expect(placementVerdict(zoo(1_000_000), meadow, { x: 2, y: 2 }, T0)).toEqual({ ok: true, unconnected: true });
    const shop: Placement = { kind: 'shop', defId: 'feedingStation', size: 1 };
    expect(placementVerdict({ ...zoo(1_000_000), level: 2 }, shop, { x: 2, y: 2 }, T0)).toEqual({ ok: true, unconnected: true });
    const rock: Placement = { kind: 'decor', defId: 'rock', size: 1 };
    expect(placementVerdict(zoo(1_000_000), rock, { x: 2, y: 2 }, T0)).toEqual({ ok: true, unconnected: true });
  });

  it('does not flag a habitat that touches a path reaching the entrance', () => {
    // ENTRANCE is (7, 14): the path at (7, 13) is connected, and a meadow at (7, 11) covers (7, 12) beside it.
    const state: GameState = { ...zoo(1_000_000), objects: [testPath(1, 7, 13)], nextId: 2 };
    expect(placementVerdict(state, meadow, { x: 7, y: 11 }, T0)).toEqual({ ok: true, unconnected: false });
  });

  it('never flags a path', () => {
    expect(placementVerdict(zoo(DIRT.cost), path, { x: 2, y: 2 }, T0)).toEqual({ ok: true, unconnected: false });
  });

  it('checks the moved object at its new place', () => {
    const placed = applyCommand({ ...zoo(1_000_000), objects: [testPath(1, 7, 13)], nextId: 2 }, { type: 'place', kind: 'habitat', defId: 'meadow', x: 2, y: 2 }, T0);
    if (!placed.ok) throw new Error(placed.error);
    const moving = movePlacement(placed.state.objects[1]!)!;
    expect(placementVerdict(placed.state, moving, { x: 7, y: 11 }, T0)).toEqual({ ok: true, unconnected: false });
    expect(placementVerdict(placed.state, moving, { x: 3, y: 2 }, T0)).toEqual({ ok: true, unconnected: true });
  });
});

describe('placementVerdict of a repeated decoration', () => {
  const fountain: Placement = { kind: 'decor', defId: 'fountain', size: 1 };
  const decor = (id: number, x: number, defId = 'fountain') => ({ id, kind: 'decor' as const, x, y: 12, defId, fill: 0 });
  const row = Array.from({ length: 15 }, (_, x) => testPath(100 + x, x, 13));
  const park = (...objects: ReturnType<typeof decor>[]): GameState => ({ ...zoo(10_000), level: 20, nextId: 200, objects: [...row, ...objects] });

  it('says which one it would be and what it would attract', () => {
    expect(placementVerdict(park(decor(1, 5)), fountain, { x: 6, y: 12 }, T0)).toEqual({ ok: true, unconnected: false, repeat: { rank: 2, attractiveness: 16, alone: 20 } });
  });

  it('says nothing for the first one, one farther off, a bin or a moved one', () => {
    const plain = { ok: true, unconnected: false };
    expect(placementVerdict(park(), fountain, { x: 6, y: 12 }, T0)).toEqual(plain);
    expect(placementVerdict(park(decor(1, 2)), fountain, { x: 6, y: 12 }, T0)).toEqual(plain);
    const bins = park({ ...decor(1, 5, 'bin'), y: 13 });
    expect(placementVerdict(bins, { kind: 'decor', defId: 'bin', size: 1 }, { x: 6, y: 13 }, T0)).toEqual(plain);
    expect(placementVerdict(park(decor(1, 5), decor(2, 12)), { ...fountain, moveId: 2 }, { x: 6, y: 12 }, T0)).toEqual(plain);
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
    expect(placementVerdict(s, movePlacement(habitat!)!, { x: 3, y: 2 }, T0).ok).toBe(true);
    expect(placementVerdict(s, movePlacement(bench!)!, { x: 9, y: 8 }, T0).ok).toBe(false);
    expect(applyCommand(s, placeCommand(movePlacement(bench!)!, 9, 8), T0)).toEqual({ ok: false, error: 'needsPath' });
  });
});

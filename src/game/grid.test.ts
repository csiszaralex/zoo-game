import { describe, expect, it } from 'vitest';
import { ENTRANCE } from '../data';
import { canPlace, connectedObjectIds, detachedBy, footprint } from './grid';
import { newGoals } from './goals';
import { SAVE_VERSION } from './saveVersion';
import { testHabitat, testPath } from './testAnimal';
import type { GameState, PlacedObject } from './types';

function makeState(objects: PlacedObject[] = []): GameState {
  return {
    version: SAVE_VERSION,
    playerId: 'test',
    createdAt: 0,
    birthdaySeen: 0, safari: { trips: 1, day: 0, made: 0, trip: null },
    playedAt: 0,
    seed: 1,
    rng: 1,
    coins: 0,
    premium: 0,
    xp: 0,
    level: 1,
    stock: { grass: 0, meat: 0, grain: 0, fish: 0, fruit: 0, water: 0 },
    mainBuilding: { lastCollectedAt: 0, since: 0, settledAt: 0, banked: 0 },
    areas: [],
    traits: [],
    objects,
    nextId: 100,
    studbook: [],
    firstSteps: null,
    goals: newGoals(false),
    trashAt: null,
  };
}

const habitat = (id: number, x: number, y: number): PlacedObject => testHabitat(id, [], { x, y, defId: 'meadow' });
const path = (id: number, x: number, y: number): PlacedObject => testPath(id, x, y);
const decor = (id: number, x: number, y: number, defId: string): PlacedObject => ({
  id,
  kind: 'decor',
  x,
  y,
  defId,
  fill: 0,
});

describe('footprint', () => {
  it("covers the definition's size: a 2x2 habitat, a 1x1 shop and decoration, a 1x1 path", () => {
    expect(footprint({ kind: 'habitat', defId: 'meadow', x: 3, y: 4 })).toEqual([
      { x: 3, y: 4 },
      { x: 4, y: 4 },
      { x: 3, y: 5 },
      { x: 4, y: 5 },
    ]);
    expect(footprint({ kind: 'shop', defId: 'feedingStation', x: 3, y: 4 })).toEqual([{ x: 3, y: 4 }]);
    expect(footprint({ kind: 'decor', defId: 'rock', x: 3, y: 4 })).toEqual([{ x: 3, y: 4 }]);
    expect(footprint({ kind: 'path', x: 3, y: 4 })).toEqual([{ x: 3, y: 4 }]);
  });
});

describe('canPlace', () => {
  it('rejects placement outside the 15x15 grid', () => {
    expect(canPlace(makeState(), 'habitat', 2, 14, 0)).toBe('outOfBounds');
    expect(canPlace(makeState(), 'path', 1, -1, 0)).toBe('outOfBounds');
    expect(canPlace(makeState(), 'path', 1, 0, 15)).toBe('outOfBounds');
  });

  it('rejects overlapping footprints', () => {
    const s = makeState([habitat(1, 2, 2)]);
    expect(canPlace(s, 'habitat', 2, 3, 3)).toBe('occupied');
    expect(canPlace(s, 'habitat', 2, 4, 2)).toBeNull();
  });

  it('rejects building on the entrance tile', () => {
    expect(canPlace(makeState(), 'path', 1, ENTRANCE.x, ENTRANCE.y)).toBe('entranceBlocked');
    expect(canPlace(makeState(), 'habitat', 2, ENTRANCE.x, ENTRANCE.y - 1)).toBe('entranceBlocked');
  });

  it('ignoreId allows moving an object onto its own previous tiles', () => {
    const s = makeState([habitat(1, 2, 2)]);
    expect(canPlace(s, 'habitat', 2, 3, 2)).toBe('occupied');
    expect(canPlace(s, 'habitat', 2, 3, 2, 1)).toBeNull();
  });

  it('placing a path on an existing path is occupied', () => {
    expect(canPlace(makeState([path(1, 3, 3)]), 'path', 1, 3, 3)).toBe('occupied');
  });

  it('non-pathOnly decor on a path tile is occupied', () => {
    const s = makeState([path(1, 3, 3)]);
    expect(canPlace(s, 'decor', 1, 3, 3, undefined, { pathOnly: false })).toBe('occupied');
  });

  it('pathOnly decor needs a path tile', () => {
    const s = makeState([path(1, 3, 3)]);
    expect(canPlace(s, 'decor', 1, 4, 3, undefined, { pathOnly: true })).toBe('needsPath');
    expect(canPlace(s, 'decor', 1, 3, 3, undefined, { pathOnly: true })).toBeNull();
  });

  it('pathOnly decor on a path already holding decor is occupied', () => {
    const s = makeState([path(1, 3, 3), decor(2, 3, 3, 'bench')]);
    expect(canPlace(s, 'decor', 1, 3, 3, undefined, { pathOnly: true })).toBe('occupied');
  });
});

describe('connectedObjectIds', () => {
  const chain = (): PlacedObject[] => [path(1, 7, 13), path(2, 7, 12), path(3, 7, 11)];

  it('habitat next to a path chain from the entrance is connected', () => {
    const s = makeState([...chain(), habitat(10, 8, 10)]);
    const ids = connectedObjectIds(s);
    expect(ids.has(1) && ids.has(2) && ids.has(3)).toBe(true);
    expect(ids.has(10)).toBe(true);
  });

  it('habitat with a gap in the path is not connected', () => {
    const s = makeState([path(1, 7, 13), path(3, 7, 11), habitat(10, 8, 10)]);
    const ids = connectedObjectIds(s);
    expect(ids.has(1)).toBe(true);
    expect(ids.has(3)).toBe(false);
    expect(ids.has(10)).toBe(false);
  });

  it('diagonal path does not connect', () => {
    const s = makeState([path(1, 8, 13)]);
    expect(connectedObjectIds(s).has(1)).toBe(false);
  });

  it('object adjacent to the entrance itself is connected', () => {
    const s = makeState([habitat(10, 8, 13)]);
    expect(connectedObjectIds(s).has(10)).toBe(true);
  });

  it('pathOnly decor is connected iff its own tile holds a reachable path', () => {
    const s = makeState([...chain(), decor(20, 7, 12, 'bench'), path(4, 3, 3), decor(21, 3, 3, 'bench')]);
    const ids = connectedObjectIds(s);
    expect(ids.has(20)).toBe(true);
    expect(ids.has(21)).toBe(false);
  });

  it('non-pathOnly decor adjacent to a reachable path is connected', () => {
    const s = makeState([...chain(), decor(20, 6, 12, 'rock')]);
    expect(connectedObjectIds(s).has(20)).toBe(true);
  });
});

describe('detachedBy', () => {
  it('counts the habitats, shops and decorations that lose their only way, not the paths', () => {
    const s = makeState([path(1, 7, 13), path(2, 7, 12), path(3, 7, 11), habitat(10, 8, 10), decor(20, 6, 11, 'rock'), decor(21, 6, 13, 'rock')]);
    expect(detachedBy(s, 2)).toBe(2);
    expect(detachedBy(s, 10)).toBe(0);
  });

  it('is 0 when another way remains, or when they had none before', () => {
    const ring = [path(1, 7, 13), path(2, 7, 12), path(3, 8, 12), path(4, 7, 11), path(5, 8, 11)];
    expect(detachedBy(makeState([...ring, decor(20, 9, 11, 'rock')]), 3)).toBe(0);
    expect(detachedBy(makeState([path(1, 3, 3), decor(20, 3, 4, 'rock')]), 1)).toBe(0);
  });
});

import { afterEach, describe, expect, it } from 'vitest';
import { createNewGame, type GameState } from '../game';
import { testHabitat } from '../game/testAnimal';
import { highlightedFootprint, objectAt, setHighlight, useHighlightStore } from './highlight';
import { MAIN_BUILDING_TILES } from './tiles';

const state: GameState = {
  ...createNewGame(0, 'p1', 1),
  objects: [testHabitat(7, [], { x: 4, y: 2 })],
};

afterEach(() => setHighlight(null));

describe('highlight', () => {
  it('starts with nothing highlighted', () => {
    expect(useHighlightStore.getState().id).toBeNull();
    expect(highlightedFootprint(state, useHighlightStore.getState().id)).toBeNull();
  });

  it('gives the corner tile and size of the highlighted object, nothing for an id no longer in the state', () => {
    setHighlight(7);
    expect(highlightedFootprint(state, useHighlightStore.getState().id)).toEqual({ x: 4, y: 2, size: 2 });
    setHighlight(99);
    expect(highlightedFootprint(state, useHighlightStore.getState().id)).toBeNull();
  });
});

describe('objectAt and the demolish tone', () => {
  const zoo: GameState = {
    ...createNewGame(0, 'p1', 1),
    objects: [testHabitat(7, [], { x: 4, y: 2 }), { id: 8, kind: 'path', x: 1, y: 1 }, { id: 9, kind: 'decor', defId: 'bench', x: 1, y: 1 }, { id: 10, kind: 'path', x: 2, y: 1 }],
  };

  it('finds the object on a tile: any tile of a habitat, a bench before the path under it, a path, nothing, the main building', () => {
    expect(objectAt(zoo, { x: 5, y: 3 })).toBe(7);
    expect(objectAt(zoo, { x: 1, y: 1 })).toBe(9);
    expect(objectAt(zoo, { x: 2, y: 1 })).toBe(10);
    expect(objectAt(zoo, { x: 0, y: 0 })).toBeNull();
    expect(objectAt(zoo, MAIN_BUILDING_TILES[0]!)).toBe('main');
  });

  it('keeps the tone it was set with', () => {
    setHighlight(7, 'demolish');
    expect(useHighlightStore.getState()).toMatchObject({ id: 7, tone: 'demolish' });
    setHighlight(7);
    expect(useHighlightStore.getState().tone).toBe('point');
  });
});

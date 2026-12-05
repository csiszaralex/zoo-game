import { afterEach, describe, expect, it } from 'vitest';
import { createNewGame, type GameState } from '../game';
import { fullMeters } from '../game/meters';
import { highlightedFootprint, setHighlight, useHighlightStore } from './highlight';

const state: GameState = {
  ...createNewGame(0, 'p1', 1),
  objects: [{ id: 7, kind: 'habitat', x: 4, y: 2, defId: 'savanna', animals: [], meters: fullMeters(0) }],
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

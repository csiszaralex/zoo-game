import { afterEach, describe, expect, it, vi } from 'vitest';
import { getPath, getShop } from '../data';
import { applyCommand, createNewGame, type GameState } from '../game';
import { initGameStore, useGameStore } from '../store/gameStore';
import { testHabitat, testPath } from '../game/testAnimal';
import { runCommand } from './command';
import { placeCommand } from '../render/placement';
import { MAIN_BUILDING_STAGES } from '../render/mainBuilding';
import { NO_MODE, buildToolOf, chooseTool, clickHasEffect, demolishAt, demolishCommand, isOnPicked, moveTarget, objectClickAction, placementOf, placesOnce, stepBack, type Mode } from './mode';

const DIRT = getPath('dirt');

const T0 = 1_000_000;

function stubSaver() {
  return { schedule: vi.fn((_s: GameState) => {}), flush: vi.fn(async () => {}), cancel: vi.fn(() => {}) };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('mode', () => {
  const placing: Mode = { kind: 'place', placement: { kind: 'path', defId: 'dirt', size: 1 } };

  it('the build tool picker: build opens the menu, demolish and move start their map mode', () => {
    expect(chooseTool('build')).toEqual({ mode: NO_MODE, menu: true });
    expect(chooseTool('demolish')).toEqual({ mode: { kind: 'demolish' }, menu: false });
    expect(chooseTool('move')).toEqual({ mode: { kind: 'move', placement: null }, menu: false });
    expect(placementOf(chooseTool('demolish').mode)).toBeNull();
    expect(placementOf(placing)).toEqual({ kind: 'path', defId: 'dirt', size: 1 });
  });

  it('build mode is on while the build menu is open or a map mode runs, and names the tool in use', () => {
    expect(buildToolOf(NO_MODE, false)).toBeNull();
    expect(buildToolOf(NO_MODE, true)).toBe('build');
    expect(buildToolOf(placing, false)).toBe('build');
    expect(buildToolOf({ kind: 'demolish' }, false)).toBe('demolish');
    expect(buildToolOf({ kind: 'move', placement: null }, false)).toBe('move');
  });

  it('a click in demolish mode sells the object, the main building gives no command', () => {
    expect(demolishCommand(42)).toEqual({ type: 'sell', id: 42 });
    expect(demolishCommand('main')).toBeNull();
  });

  it('selling a path in demolish mode removes it and refunds its resale', () => {
    const start: GameState = {
      ...createNewGame(T0, 'p1', 1),
      objects: [testPath(10, 7, 13)],
      nextId: 11,
    };
    initGameStore(start, stubSaver());
    vi.spyOn(Date, 'now').mockReturnValue(T0);

    const cmd = demolishCommand(10);
    expect(cmd).not.toBeNull();
    if (!cmd) return;
    expect(runCommand(cmd)).toBe(true);

    const after = useGameStore.getState().state;
    expect(after.objects).toEqual([]);
    expect(after.coins).toBe(start.coins + DIRT.resale);
  });

  it('placementOf gives the picked object of move mode', () => {
    const picked: Mode = { kind: 'move', placement: { kind: 'shop', defId: 'toyBooth', size: 1, moveId: 4 } };
    expect(placementOf(picked)).toEqual({ kind: 'shop', defId: 'toyBooth', size: 1, moveId: 4 });
    expect(placementOf({ kind: 'move', placement: null })).toBeNull();
  });

  it('moving a habitat takes its animals and meters along; the main building and paths cannot be picked', () => {
    let start: GameState = { ...createNewGame(T0, 'p1', 1), coins: 10_000 };
    initGameStore(start, stubSaver());
    vi.spyOn(Date, 'now').mockReturnValue(T0);
    expect(runCommand({ type: 'place', kind: 'habitat', defId: 'savanna', x: 2, y: 2 })).toBe(true);
    const id = useGameStore.getState().state.objects.at(-1)!.id;
    expect(runCommand({ type: 'buyAnimal', habitatId: id, speciesId: 'zebra', sex: 'f' })).toBe(true);
    expect(runCommand({ type: 'place', kind: 'path', x: 9, y: 9 })).toBe(true);
    start = useGameStore.getState().state;
    const pathId = start.objects.at(-1)!.id;

    expect(moveTarget('main', start)).toBeNull();
    expect(moveTarget(pathId, start)).toBeNull();
    const picked = moveTarget(id, start);
    expect(picked).toEqual({ kind: 'habitat', defId: 'savanna', size: 2, moveId: id });
    expect(runCommand(placeCommand(picked!, 5, 2))).toBe(true);

    const before = start.objects.find((o) => o.id === id)!;
    const after = useGameStore.getState().state.objects.find((o) => o.id === id)!;
    expect(after).toEqual({ ...before, x: 5, y: 2 });
    expect(useGameStore.getState().state.coins).toBe(start.coins);
  });

  it('a click on the picked object itself is told apart from a click on a new spot', () => {
    let s: GameState = { ...createNewGame(T0, 'p1', 1), coins: 10_000 };
    const r = applyCommand(s, { type: 'place', kind: 'habitat', defId: 'savanna', x: 2, y: 2 }, T0);
    if (!r.ok) throw new Error(r.error);
    s = r.state;
    const picked = moveTarget(s.objects.at(-1)!.id, s)!;
    expect(isOnPicked(picked, s, 2, 2)).toBe(true);
    expect(isOnPicked(picked, s, 3, 3)).toBe(true); // the far tile of the 2x2 footprint
    expect(isOnPicked(picked, s, 4, 3)).toBe(false);
  });
});

describe('placesOnce', () => {
  it('a habitat, a shop and the breeding centre are placed once; decorations and paths repeat', () => {
    expect(placesOnce({ kind: 'habitat', defId: 'meadow', size: 2 })).toBe(true);
    expect(placesOnce({ kind: 'shop', defId: 'toyBooth', size: 1 })).toBe(true);
    expect(placesOnce({ kind: 'centre', defId: 'breedingCentre', size: 2 })).toBe(true);
    expect(placesOnce({ kind: 'decor', defId: 'bench', size: 1 })).toBe(false);
    expect(placesOnce({ kind: 'path', defId: 'dirt', size: 1 })).toBe(false);
  });
});

describe('clickHasEffect', () => {
  const state = {
    ...createNewGame(0, 'p1', 1),
    objects: [
      testHabitat(1, []),
      { id: 2, kind: 'shop' as const, x: 3, y: 3, defId: 'toyBooth', lastCollectedAt: 0 },
      testPath(3, 4, 4),
      { ...testPath(6, 5, 4), trash: 2 },
      { id: 4, kind: 'decor' as const, x: 5, y: 5, defId: 'rock', fill: 0 },
    ],
  };

  it('without a mode: true where a click collects, opens or cleans, false where it only closes the panel', () => {
    expect(clickHasEffect(NO_MODE, 'main', state)).toBe(true);
    expect(clickHasEffect(NO_MODE, 2, state)).toBe(true);
    expect(clickHasEffect(NO_MODE, 1, state)).toBe(true);
    expect(clickHasEffect(NO_MODE, 6, state)).toBe(true);
    expect(clickHasEffect(NO_MODE, 3, state)).toBe(false);
    expect(clickHasEffect(NO_MODE, 4, state)).toBe(false);
  });

  it('in move mode before a pick: true on what can be moved, false on the main building and a path', () => {
    const picking: Mode = { kind: 'move', placement: null };
    expect(clickHasEffect(picking, 4, state)).toBe(true);
    expect(clickHasEffect(picking, 1, state)).toBe(true);
    expect(clickHasEffect(picking, 'main', state)).toBe(false);
    expect(clickHasEffect(picking, 3, state)).toBe(false);
  });

  it('false in the modes where objects take no clicks', () => {
    expect(clickHasEffect({ kind: 'demolish' }, 2, state)).toBe(false);
    expect(clickHasEffect({ kind: 'place', placement: { kind: 'path', defId: 'dirt', size: 1 } }, 2, state)).toBe(false);
  });
});

describe('objectClickAction', () => {
  it('collects at the main building, opens a habitat or the centre, and closes the panel on a path or a decoration', () => {
    const state = {
      ...createNewGame(0, 'p1', 1),
      objects: [
        testHabitat(1, []),
        testPath(3, 4, 4),
        { id: 4, kind: 'decor' as const, x: 5, y: 5, defId: 'rock', fill: 0 },
        { id: 5, kind: 'centre' as const, x: 8, y: 8, defId: 'breedingCentre', slots: [] },
      ],
    };
    expect(objectClickAction('main', state, T0)).toEqual({ type: 'collect' });
    expect(objectClickAction(1, state, T0)).toEqual({ type: 'open', panel: { kind: 'habitat', id: 1 } });
    expect(objectClickAction(5, state, T0)).toEqual({ type: 'open', panel: { kind: 'centre', id: 5 } });
    expect(objectClickAction(3, state, T0)).toEqual({ type: 'close' });
    expect(objectClickAction(4, state, T0)).toEqual({ type: 'close' });
  });

  it('a shop collects once coins wait in it, and opens its panel until then or while it is off the paths', () => {
    const shop = { id: 2, kind: 'shop' as const, x: 8, y: 13, defId: 'toyBooth', lastCollectedAt: 0 };
    const connected = { ...createNewGame(0, 'p1', 1), objects: [shop, testPath(3, 7, 13)] };
    const { periodMs } = getShop('toyBooth');
    const open = { type: 'open', panel: { kind: 'shop', id: 2 } };
    expect(objectClickAction(2, connected, periodMs - 1)).toEqual(open);
    expect(objectClickAction(2, connected, periodMs)).toEqual({ type: 'collect' });
    expect(objectClickAction(2, { ...connected, objects: [shop] }, periodMs)).toEqual(open);
  });

  const street = (trash: number, fill: number) => ({
    ...createNewGame(0, 'p1', 1),
    objects: [
      { ...testPath(3, 4, 4), trash },
      testPath(6, 5, 4),
      { id: 7, kind: 'decor' as const, x: 5, y: 4, defId: 'bin', fill },
    ],
  });

  it('a click on a littered path cleans it', () => {
    expect(objectClickAction(3, street(2, 0), T0)).toEqual({ type: 'clean' });
  });

  it('a click on a clean path still closes the panel', () => {
    expect(objectClickAction(3, street(0, 0), T0)).toEqual({ type: 'close' });
  });

  it('a click on a bin with trash empties it', () => {
    expect(objectClickAction(7, street(0, 4), T0)).toEqual({ type: 'empty' });
  });

  it('a click on an empty bin closes the panel', () => {
    expect(objectClickAction(7, street(0, 0), T0)).toEqual({ type: 'close' });
  });
});

describe('stepBack', () => {
  it('right click or Escape drops a path line anchor first, then returns from placing to the build menu', () => {
    const path = { kind: 'path' as const, defId: 'dirt' as const, size: 1 as const };
    expect(stepBack({ kind: 'place', placement: path, anchor: { x: 1, y: 2 } })).toEqual({
      mode: { kind: 'place', placement: path, anchor: null },
      menu: false,
    });
    expect(stepBack({ kind: 'place', placement: path, anchor: null })).toEqual({ mode: NO_MODE, menu: true });
  });

  it('leaves build mode from demolish and move', () => {
    expect(stepBack({ kind: 'demolish' })).toEqual({ mode: NO_MODE, menu: false });
    expect(stepBack({ kind: 'move', placement: null })).toEqual({ mode: NO_MODE, menu: false });
    expect(stepBack(NO_MODE)).toEqual({ mode: NO_MODE, menu: false });
  });
});

describe('demolishAt', () => {
  it('sells what stands on the clicked tile, the same thing the demolish highlight shows', () => {
    const state = {
      ...createNewGame(0, 'p1', 1),
      objects: [testPath(3, 4, 4), { id: 4, kind: 'decor' as const, x: 4, y: 4, defId: 'bench', fill: 0 }],
    };
    expect(demolishAt(state, { x: 4, y: 4 })).toEqual({ type: 'sell', id: 4 });
    expect(demolishAt(state, { x: 9, y: 9 })).toBeNull();
    expect(demolishAt(state, MAIN_BUILDING_STAGES[0]!.tiles[0]!)).toBeNull();
  });
});

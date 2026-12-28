import { describe, expect, it } from 'vitest';
import type { Placement } from '../render/placement';
import { ENTRANCE } from '../data';
import { createNewGame } from '../game';
import { testAnimal, testHabitat, testPath } from '../game/testAnimal';
import { useGameStore } from '../store/gameStore';
import { demolishBarText, placementBarHint } from './BuildMenu';

const path: Placement = { kind: 'path', defId: 'dirt', size: 1 };
const meadow: Placement = { kind: 'habitat', defId: 'meadow', size: 2 };
const occupied = { ok: false, error: 'occupied' } as const;

describe('placementBarHint', () => {
  it('keeps the path hint over a refused tile: the first click only marks where the line starts', () => {
    expect(placementBarHint(path, null, occupied)).toEqual({ hint: 'Kattints a kezdőpontra, majd a végpontra; húzással is rakhatsz ösvényt.', tone: 'plain' });
  });

  it('shows the price of a path line once it has a start', () => {
    expect(placementBarHint(path, { cost: 20, blocked: 0 }, occupied)).toEqual({ hint: 'Ez a szakasz 20 érme.', tone: 'plain' });
  });

  it('says why another object cannot go on the tile, or that it would earn nothing there', () => {
    expect(placementBarHint(meadow, null, occupied)).toEqual({ hint: 'Ez a hely foglalt.', tone: 'bad' });
    useGameStore.setState({ state: createNewGame(0, 'test', 1) });
    // The first habitat of a new game: its path is the next step, so no warning.
    expect(placementBarHint(meadow, null, { ok: true, unconnected: true })).toEqual({ hint: 'Az ösvényt a következő lépésben kötöd be.', tone: 'plain' });
    useGameStore.setState({ state: { ...createNewGame(0, 'test', 1), firstSteps: null } });
    expect(placementBarHint(meadow, null, { ok: true, unconnected: true })?.tone).toBe('warn');
    expect(placementBarHint(meadow, null, { ok: true, unconnected: false })).toEqual({ hint: 'Kattints egy mezőre a lerakáshoz.', tone: 'plain' });
  });
});

describe('placementBarHint of a repeated decoration', () => {
  it('names its place in the row and what it is worth there', () => {
    const verdict = { ok: true, unconnected: false, repeat: { rank: 3, attractiveness: 12.8, alone: 20 } } as const;
    expect(placementBarHint({ kind: 'decor', defId: 'fountain', size: 1 }, null, verdict)).toEqual({
      hint: 'Ez lenne a 3. ilyen dísz a közelben: 20 helyett 12,8 vonzerőt ad.',
      tone: 'warn',
    });
  });
});

describe('demolishBarText', () => {
  const path = testPath(1, ENTRANCE.x, ENTRANCE.y - 1);
  const habitat = { ...testHabitat(2, []), x: ENTRANCE.x + 1, y: ENTRANCE.y - 2 };
  const state = { ...createNewGame(0, 'p1', 1), objects: [path, habitat], nextId: 3 };

  it('explains the mode while nothing is under the pointer', () => {
    expect(demolishBarText(state, null, 0)).toMatchObject({ title: 'Bontás', tone: 'plain' });
    expect(demolishBarText(state, 99, 0).title).toBe('Bontás');
  });

  it('names the target and what its sale pays, or why it cannot be sold', () => {
    expect(demolishBarText(state, 2, 0)).toEqual({ title: 'Szavanna bontása', hint: 'Az eladás 20 érmét ad.', tone: 'plain' });
    const lived = { ...state, objects: [path, { ...habitat, animals: [testAnimal(9, 'x', 'm')] }] };
    expect(demolishBarText(lived, 2, 0)).toMatchObject({ hint: 'Előbb add el az állatokat.', tone: 'bad' });
  });

  it('warns when the sale would cut something off the entrance', () => {
    const r = demolishBarText(state, 1, 0);
    expect(r.tone).toBe('warn');
    expect(r.hint).toContain('Ennyi épület és dísz maradna út nélkül: 1.');
  });
});

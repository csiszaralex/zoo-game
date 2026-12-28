import { describe, expect, it } from 'vitest';
import { createNewGame, type GameState, type HabitatObj } from '../game';
import { testAnimal, testHabitat } from '../game/testAnimal';
import type { Mode } from './mode';
import { escapeStep, followState, panelAfterReplace, ringAfter, ringFollowState, type OpenPanel } from './panels';

const habitat = (id: number, animals: HabitatObj['animals']): HabitatObj => testHabitat(id, animals);
const zoo = (...objects: HabitatObj[]): GameState => ({ ...createNewGame(0, 'p1', 1), objects });
const sheet: OpenPanel = { kind: 'animal', habitatId: 1, animalId: 11 };

describe('followState', () => {
  it('keeps the animal sheet while the animal stays put', () => {
    expect(followState(sheet, zoo(habitat(1, [testAnimal(11, 'zebra', 'f')])))).toBe(sheet);
  });

  it('follows a moved animal into its new habitat', () => {
    const s = zoo(habitat(1, []), habitat(2, [testAnimal(11, 'zebra', 'f')]));
    expect(followState(sheet, s)).toEqual({ kind: 'animal', habitatId: 2, animalId: 11 });
  });

  it('returns to the habitat panel once the animal is sold', () => {
    expect(followState(sheet, zoo(habitat(1, [])))).toEqual({ kind: 'habitat', id: 1 });
  });

  it('a centre panel closes once the centre is gone', () => {
    const centre: OpenPanel = { kind: 'centre', id: 50 };
    const withCentre = { ...zoo(), objects: [{ id: 50, kind: 'centre' as const, x: 0, y: 0, defId: 'breedingCentre', slots: [] }] };
    expect(followState(centre, withCentre)).toBe(centre);
    expect(followState(centre, zoo())).toBeNull();
  });

  it('a shop panel closes once the shop is gone', () => {
    const panel: OpenPanel = { kind: 'shop', id: 50 };
    const withShop = { ...zoo(), objects: [{ id: 50, kind: 'shop' as const, x: 0, y: 0, defId: 'toyBooth', lastCollectedAt: 0 }] };
    expect(followState(panel, withShop)).toBe(panel);
    expect(followState(panel, zoo())).toBeNull();
  });

  it('keeps the same habitat panel object while its habitat stands', () => {
    const p: OpenPanel = { kind: 'habitat', id: 1 };
    expect(followState(p, zoo(habitat(1, [])))).toBe(p);
  });

  it('closes when the habitat is gone too, and a habitat panel closes with its habitat', () => {
    expect(followState(sheet, zoo())).toBeNull();
    expect(followState({ kind: 'habitat', id: 1 }, zoo())).toBeNull();
    const settings: OpenPanel = { kind: 'settings' };
    expect(followState(settings, zoo())).toBe(settings);
  });
});

describe('care ring', () => {
  const habitatPanel: OpenPanel = { kind: 'habitat', id: 1 };
  const demolish: Mode = { kind: 'demolish' };

  it('closes with its habitat', () => {
    expect(ringFollowState(1, zoo(habitat(1, [])))).toBe(1);
    expect(ringFollowState(1, zoo())).toBeNull();
    expect(ringFollowState(null, zoo())).toBeNull();
  });

  it('closes when a panel opens', () => {
    expect(ringAfter(1, null, habitatPanel, false)).toBeNull();
    expect(ringAfter(1, habitatPanel, { kind: 'settings' }, false)).toBeNull();
  });

  it('stays open when a panel closes or a store update keeps the same panel object', () => {
    expect(ringAfter(1, habitatPanel, null, false)).toBe(1);
    expect(ringAfter(1, habitatPanel, habitatPanel, false)).toBe(1);
  });

  it('closes while build mode is on', () => {
    expect(ringAfter(1, null, null, true)).toBeNull();
  });

  it('Escape closes the ring first, even in a map mode', () => {
    expect(escapeStep(1, demolish)).toBe('ring');
  });

  it('without a ring Escape steps back in a map mode, then closes the panel', () => {
    expect(escapeStep(null, demolish)).toBe('mode');
    expect(escapeStep(null, { kind: 'none' })).toBe('panel');
  });
});

it('another park closes only the panels about something in the old one', () => {
  for (const p of [{ kind: 'habitat', id: 1 }, { kind: 'shop', id: 1 }, { kind: 'centre', id: 1 }, { kind: 'animal', habitatId: 1, animalId: 2 }] as const) expect(panelAfterReplace(p)).toBe(null);
  const settings = { kind: 'settings' } as const;
  expect(panelAfterReplace(settings)).toBe(settings);
  expect(panelAfterReplace(null)).toBe(null);
});

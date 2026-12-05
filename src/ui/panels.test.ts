import { describe, expect, it } from 'vitest';
import { createNewGame, type GameState, type HabitatObj } from '../game';
import { testAnimal, testHabitat } from '../game/testAnimal';
import { followState, type OpenPanel } from './panels';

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

  it('closes when the habitat is gone too, and a habitat panel closes with its habitat', () => {
    expect(followState(sheet, zoo())).toBeNull();
    expect(followState({ kind: 'habitat', id: 1 }, zoo())).toBeNull();
    const settings: OpenPanel = { kind: 'settings' };
    expect(followState(settings, zoo())).toBe(settings);
  });
});

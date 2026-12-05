import { describe, expect, it } from 'vitest';
import { createNewGame, type GameState, type HabitatObj } from '../game';
import { fullMeters } from '../game/meters';
import { testAnimal } from '../game/testAnimal';
import { followState, type OpenPanel } from './panels';

const habitat = (id: number, animals: HabitatObj['animals']): HabitatObj => ({
  id,
  kind: 'habitat',
  x: id * 10,
  y: 0,
  defId: 'savanna',
  animals,
  meters: fullMeters(0),
});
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

  it('closes when the habitat is gone too, and a habitat panel closes with its habitat', () => {
    expect(followState(sheet, zoo())).toBeNull();
    expect(followState({ kind: 'habitat', id: 1 }, zoo())).toBeNull();
    const settings: OpenPanel = { kind: 'settings' };
    expect(followState(settings, zoo())).toBe(settings);
  });
});

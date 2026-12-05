import { describe, expect, it } from 'vitest';
import { createNewGame, type GameState, type HabitatObj } from '../game';
import { fullMeters } from '../game/meters';
import { testAnimal } from '../game/testAnimal';
import { ageText, animalHome, leavesNoPair, moveTargets } from './animalInfo';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe('ageText', () => {
  it('says "ma érkezett" under an hour, hours under a day, whole days after', () => {
    expect(ageText(0, 59 * MIN)).toBe('ma érkezett');
    expect(ageText(0, HOUR)).toBe('1 órás');
    expect(ageText(0, DAY - MIN)).toBe('23 órás');
    expect(ageText(0, DAY)).toBe('1 napos');
    expect(ageText(0, 3.5 * DAY)).toBe('3 napos');
  });
});

const habitat = (id: number, animals: HabitatObj['animals']): HabitatObj => ({
  id,
  kind: 'habitat',
  x: id * 10,
  y: 0,
  defId: 'savanna',
  animals,
  meters: fullMeters(0),
});

describe('leavesNoPair', () => {
  it('is true only when the animal is the last of its sex in a pair', () => {
    const pair = habitat(1, [testAnimal(1, 'zebra', 'm'), testAnimal(2, 'zebra', 'f')]);
    expect(leavesNoPair(pair, 1)).toBe(true);
    const twoMales = habitat(1, [testAnimal(1, 'zebra', 'm'), testAnimal(3, 'zebra', 'm'), testAnimal(2, 'zebra', 'f')]);
    expect(leavesNoPair(twoMales, 1)).toBe(false);
    const females = habitat(1, [testAnimal(2, 'zebra', 'f'), testAnimal(4, 'zebra', 'f')]);
    expect(leavesNoPair(females, 2)).toBe(false);
  });
});

describe('moveTargets', () => {
  it('lists only empty or same-species habitats that are not full and not the source', () => {
    const state: GameState = {
      ...createNewGame(0, 'p1', 1),
      objects: [
        habitat(1, [testAnimal(11, 'zebra', 'f')]),
        habitat(2, []),
        habitat(3, [testAnimal(31, 'zebra', 'm')]),
        habitat(4, [testAnimal(41, 'lion', 'f')]),
        habitat(5, Array.from({ length: 6 }, (_, i) => testAnimal(51 + i, 'zebra', 'f'))),
      ],
    };
    expect(moveTargets(state, 1, 11).map((h) => h.id)).toEqual([2, 3]);
  });
});

describe('animalHome', () => {
  it('finds the habitat the animal lives in, or nothing once it is gone', () => {
    const state: GameState = {
      ...createNewGame(0, 'p1', 1),
      objects: [habitat(1, [testAnimal(11, 'zebra', 'f')]), habitat(2, [testAnimal(21, 'zebra', 'm')])],
    };
    expect(animalHome(state, 21)?.id).toBe(2);
    expect(animalHome(state, 99)).toBeUndefined();
  });
});

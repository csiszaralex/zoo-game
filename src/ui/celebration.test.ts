import { beforeEach, describe, expect, it } from 'vitest';
import { createNewGame, type Animal, type GameEvent, type GameState } from '../game';
import { testAnimal, testHabitat } from '../game/testAnimal';
import { dismissCelebration, isCelebratedCub, recordCelebration, useCelebrationStore } from './celebration';

const zoo = (...animals: Animal[]): GameState => ({ ...createNewGame(0, 'test', 1), objects: [testHabitat(1, animals)] });
const born = (animalId: number): GameEvent => ({ type: 'born', habitatId: 1, animalId, speciesId: 'fox', name: 'Teszt', xp: 0 });
const queue = () => useCelebrationStore.getState().queue;

describe('recordCelebration', () => {
  it('celebrates the first cub of the park, not a bought animal or the second cub', () => {
    const cub = (id: number) => ({ ...testAnimal(id, 'fox', 'f'), motherId: 1, fatherId: 2 });
    recordCelebration(zoo(testAnimal(1, 'fox', 'f'), testAnimal(2, 'fox', 'm')), { type: 'animalBought', habitatId: 1, animalId: 2, name: 'Teszt' } as GameEvent);
    expect(queue()).toEqual([]);
    recordCelebration(zoo(cub(3)), born(3));
    expect(queue()).toEqual([{ kind: 'firstCub', animalId: 3 }]);
    expect([isCelebratedCub(3), isCelebratedCub(4)]).toEqual([true, false]);
    recordCelebration(zoo(cub(3), cub(4)), born(4));
    expect(queue()).toHaveLength(1);
  });

  beforeEach(() => useCelebrationStore.setState({ queue: [] }));

  it('celebrates the first animal of a variant, not the next ones or the usual colour', () => {
    const silver = (id: number) => ({ ...testAnimal(id, 'fox', 'f'), genes: { silverFox: 2 as const } });
    const state = zoo(testAnimal(1, 'fox', 'm'), silver(2), silver(3));
    for (const id of [1, 2, 3]) recordCelebration(state, born(id));
    expect(queue()).toEqual([{ kind: 'variant', gene: 'silverFox', animalId: 2 }]);
    dismissCelebration();
    expect(queue()).toEqual([]);
  });

  it('celebrates a finished page after the variant that finished it', () => {
    const cub = { ...testAnimal(3, 'lion', 'f'), motherId: 1, fatherId: 2, genes: { whiteLion: 2 as const } };
    const state = zoo(testAnimal(1, 'lion', 'f'), testAnimal(2, 'lion', 'm'), cub);
    recordCelebration(state, born(3));
    expect(queue()).toEqual([{ kind: 'variant', gene: 'whiteLion', animalId: 3 }, { kind: 'page', speciesId: 'lion' }]);
  });
});

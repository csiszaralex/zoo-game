import { beforeEach, describe, expect, it } from 'vitest';
import { createNewGame, type GameEvent, type GameState } from '../game';
import { testAnimal, testHabitat } from '../game/testAnimal';
import { dismissNewVariant, recordNewVariant, useNewVariantStore } from './newVariant';

const silver = (id: number) => ({ ...testAnimal(id, 'fox', 'f'), genes: { silverFox: 2 as const } });
const state: GameState = { ...createNewGame(0, 'test', 1), objects: [testHabitat(1, [testAnimal(1, 'fox', 'm'), silver(2), silver(3)])] };
const born = (animalId: number): GameEvent => ({ type: 'born', habitatId: 1, animalId, speciesId: 'fox', name: 'Teszt', xp: 0 });

describe('recordNewVariant', () => {
  beforeEach(() => useNewVariantStore.setState({ queue: [] }));

  it('celebrates the first animal of a variant, not the next ones or the usual colour', () => {
    for (const id of [1, 2, 3]) recordNewVariant(state, born(id));
    expect(useNewVariantStore.getState().queue).toEqual([{ gene: 'silverFox', animalId: 2 }]);
    dismissNewVariant();
    expect(useNewVariantStore.getState().queue).toEqual([]);
  });
});

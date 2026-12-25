import { describe, expect, it } from 'vitest';
import { testAnimal, testHabitat } from '../game/testAnimal';
import { habitatName } from './habitatName';

describe('habitatName', () => {
  it('tells the species with the habitat type', () => {
    const foxes = [testAnimal(1, 'fox', 'm'), testAnimal(2, 'fox', 'f')];
    expect(habitatName(testHabitat(1, foxes, { defId: 'meadow' }))).toBe('Rét, rókák');
  });

  it('is only the type while nobody lives there', () => {
    expect(habitatName(testHabitat(1, [], { defId: 'meadow' }))).toBe('Rét');
  });
});

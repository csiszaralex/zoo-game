import { describe, expect, it } from 'vitest';
import type { Animal } from '../game';
import { testAnimal } from '../game/testAnimal';
import { CUB_SCALE, animalScale, modelBoundaryKey, renderableAnimals } from './HabitatView';

let nextId = 1;
const animal = (speciesId: string): Animal => testAnimal(nextId++, speciesId, 'f');

describe('renderableAnimals', () => {
  it('renderableAnimals drops animals whose species has no model', () => {
    expect(renderableAnimals([animal('zebra'), animal('tortoise')]).map((a) => a.speciesId)).toEqual(['zebra']);
  });
});

describe('modelBoundaryKey', () => {
  it('changes with the species, so a restocked habitat remounts its error boundary', () => {
    expect(modelBoundaryKey([animal('zebra'), animal('zebra')])).toBe('zebra');
    expect(modelBoundaryKey([animal('donkey')])).toBe('donkey');
    expect(modelBoundaryKey([])).toBe('');
  });
});

describe('animalScale', () => {
  it('draws a cub smaller until it grows up', () => {
    const cub = { ...animal('zebra'), adultAt: 100 };
    expect(animalScale(cub, 50)).toBe(CUB_SCALE);
    expect(animalScale(cub, 100)).toBe(1);
  });
});

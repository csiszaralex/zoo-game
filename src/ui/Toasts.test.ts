import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../game';
import { birthToasts } from './Toasts';

const born = (animalId: number): Extract<GameEvent, { type: 'born' }> => ({ type: 'born', habitatId: 1, animalId, speciesId: 'zebra', name: `Z${animalId}`, xp: 0 });

describe('birthToasts', () => {
  it('names up to three births one by one and sums up more in a single toast', () => {
    expect(birthToasts([born(1), born(2)])).toEqual(['Új kölyök született: Z1 (Zebra)', 'Új kölyök született: Z2 (Zebra)']);
    expect(birthToasts([born(1), born(2), born(3), born(4)])).toEqual(['4 új kölyök született.']);
    expect(birthToasts([])).toEqual([]);
  });
});

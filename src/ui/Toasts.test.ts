import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../game';
import { birthToasts, tallyTotal } from './Toasts';

const born = (animalId: number): Extract<GameEvent, { type: 'born' }> => ({ type: 'born', habitatId: 1, animalId, speciesId: 'zebra', name: `Z${animalId}`, xp: 0 });

describe('birthToasts', () => {
  it('names up to three births one by one and sums up more in a single toast', () => {
    expect(birthToasts([born(1), born(2)])).toEqual(['Új kölyök született: Z1 (Zebra)', 'Új kölyök született: Z2 (Zebra)']);
    expect(birthToasts([born(1), born(2), born(3), born(4)])).toEqual(['4 új kölyök született.']);
    expect(birthToasts([])).toEqual([]);
  });
});

describe('tallyTotal', () => {
  it('adds a gain to the tally of the same kind still on screen', () => {
    const shown = [
      { id: 1, text: '+300 érme begyűjtve.', tone: 'info' as const, tally: { key: 'coins' as const, total: 300 } },
      { id: 2, text: '+5 XP', tone: 'info' as const, tally: { key: 'xp' as const, total: 5 } },
    ];
    expect(tallyTotal(shown, 'coins', 300)).toBe(600);
    expect(tallyTotal(shown, 'xp', 5)).toBe(10);
  });

  it('starts from the gain when no tally of that kind is on screen', () => {
    expect(tallyTotal([{ id: 1, text: 'Hiba', tone: 'error' }], 'coins', 50)).toBe(50);
  });
});

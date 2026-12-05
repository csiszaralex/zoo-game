import { describe, expect, it } from 'vitest';
import { childrenOf, findAnimal, kinship, relation, siblingsOf } from './family';
import { createNewGame } from './newGame';
import { testAnimal, testHabitat } from './testAnimal';
import type { Sex } from '../data';
import type { Animal, GameState } from './types';

/** An animal born at `bornAt` (later generations later) to the given parents. */
const born = (id: number, sex: Sex, bornAt: number, motherId: number | null, fatherId: number | null): Animal => ({
  ...testAnimal(id, 'zebra', sex),
  bornAt,
  adultAt: bornAt,
  motherId,
  fatherId,
});

// Bought: 1 m + 2 f, 3 m + 4 f, 11 f, 12 m. Children of 1 and 2: 5 m, 6 f; of 1 and 4: 7 m (half-sibling of 5 and 6).
// Cousins: 13 (5 and 11), 14 (12 and 6). The mother 2 was sold and lives on in the studbook.
const sold = born(2, 'f', 0, null, null);
const state: GameState = {
  ...createNewGame(0, 'p1', 1),
  objects: [
    testHabitat(1, [born(1, 'm', 0, null, null), born(3, 'm', 0, null, null), born(4, 'f', 0, null, null)]),
    testHabitat(2, [born(5, 'm', 10, 2, 1), born(6, 'f', 10, 2, 1), born(7, 'm', 10, 4, 1), born(11, 'f', 0, null, null)]),
    testHabitat(3, [born(12, 'm', 0, null, null), born(13, 'm', 20, 11, 5), born(14, 'f', 20, 6, 12), born(15, 'f', 30, 999, null), born(18, 'm', 20, 11, 5)]),
  ],
  studbook: [sold],
};

describe('family', () => {
  it('findAnimal finds live animals with their habitat and sold ones in the studbook', () => {
    expect(findAnimal(state, 6)).toEqual({ animal: born(6, 'f', 10, 2, 1), habitatId: 2 });
    expect(findAnimal(state, 2)).toEqual({ animal: sold, habitatId: null });
    expect(findAnimal(state, 999)).toBeUndefined();
  });

  it('childrenOf and siblingsOf include the studbook; full siblings share both parents', () => {
    expect(childrenOf(state, 2).map((a) => a.id)).toEqual([5, 6]);
    expect(childrenOf(state, 1).map((a) => a.id)).toEqual([5, 6, 7]);
    expect(siblingsOf(state, 5).map((s) => [s.animal.id, s.full])).toEqual([
      [6, true],
      [7, false],
    ]);
  });

  it('kinship: parent and child 0.25, full siblings 0.25, half-siblings 0.125, cousins 0.0625, strangers 0', () => {
    expect(kinship(state, 1, 5)).toBeCloseTo(0.25);
    expect(kinship(state, 5, 6)).toBeCloseTo(0.25);
    expect(kinship(state, 5, 7)).toBeCloseTo(0.125);
    expect(kinship(state, 13, 14)).toBeCloseTo(0.0625);
    expect(kinship(state, 1, 3)).toBe(0);
  });

  it('full siblings stay at 0.25 when their grandparents are known too (13 and 18: grandparents 1 and 2)', () => {
    expect(kinship(state, 13, 18)).toBeCloseTo(0.25);
  });

  it('relation names the closest tie in either order', () => {
    expect(relation(state, 5, 1)).toBe('parentChild');
    expect(relation(state, 1, 5)).toBe('parentChild');
    expect(relation(state, 5, 6)).toBe('siblings');
    expect(relation(state, 5, 7)).toBe('halfSiblings');
    expect(relation(state, 13, 14)).toBe('related');
    expect(relation(state, 1, 3)).toBeNull();
  });

  it('an unknown parent id ends the line without an error', () => {
    expect(kinship(state, 15, 1)).toBe(0);
    expect(siblingsOf(state, 15)).toEqual([]);
  });
});

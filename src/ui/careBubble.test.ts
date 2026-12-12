import { describe, expect, it } from 'vitest';
import { getSpecies, type CareType } from '../data';
import type { HabitatObj } from '../game';
import { testAnimal, testHabitat } from '../game/testAnimal';
import { careBubbleOf } from './careBubble';

const T0 = 1_000_000;
const zebra = getSpecies('zebra');

/** Meters at `at` with every meter at `rest` fullness, the listed ones at the given fullness instead. */
function metersAt(at: number, rest: number, fullness: Partial<Record<CareType, number>> = {}): HabitatObj['meters'] {
  const meter = (c: CareType) => ({ lastFilledAt: at - (1 - (fullness[c] ?? rest)) * zebra.drainMs[c] });
  return { feed: meter('feed'), water: meter('water'), groom: meter('groom'), cuddle: meter('cuddle') };
}

const zebras = [testAnimal(2, 'zebra', 'f'), testAnimal(3, 'zebra', 'f')];

describe('careBubbleOf', () => {
  it('no bubble while every meter is at 40% or more', () => {
    const h = testHabitat(1, zebras, { meters: metersAt(T0, 0.41) });
    expect(careBubbleOf(h, T0)).toBeNull();
  });

  it("the lowest meter's icon, the first care type on a tie", () => {
    const h = testHabitat(1, zebras, { meters: metersAt(T0, 1, { water: 0.1, cuddle: 0.1, feed: 0.3 }) });
    expect(careBubbleOf(h, T0)).toEqual({ care: 'water', bonus: false });
  });

  it('no bubble in a habitat without animals', () => {
    const h = testHabitat(1, [], { meters: metersAt(T0, 0) });
    expect(careBubbleOf(h, T0)).toBeNull();
  });

  it('marks a running bonus', () => {
    const h = testHabitat(1, zebras, { meters: metersAt(T0, 1, { groom: 0.2 }), careBonusUntil: T0 + 1000 });
    expect(careBubbleOf(h, T0)).toEqual({ care: 'groom', bonus: true });
  });
});

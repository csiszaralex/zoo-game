import { describe, expect, it } from 'vitest';
import { getSpecies, type CareType } from '../data';
import type { HabitatObj } from '../game';
import { testAnimal, testHabitat } from '../game/testAnimal';
import { MAX_ICON_BUBBLES, bubbleZoom, careBubbleOf, iconBubbles } from './careBubble';

const T0 = 1_000_000;
const zebra = getSpecies('zebra');

/** Meters at `at` with every meter at `rest` fullness, the listed ones at the given fullness instead. */
function metersAt(at: number, rest: number, fullness: Partial<Record<CareType, number>> = {}): HabitatObj['meters'] {
  const meter = (c: CareType) => ({ lastFilledAt: at - (1 - (fullness[c] ?? rest)) * zebra.drainMs[c] });
  return { feed: meter('feed'), water: meter('water'), groom: meter('groom'), cuddle: meter('cuddle') };
}

const zebras = [testAnimal(2, 'zebra', 'f'), testAnimal(3, 'zebra', 'f')];

describe('careBubbleOf', () => {
  it('no bubble while every meter is above 40%', () => {
    const h = testHabitat(1, zebras, { meters: metersAt(T0, 0.41) });
    expect(careBubbleOf(h, T0)).toBeNull();
  });

  it("the lowest meter's icon, the first care type on a tie", () => {
    const h = testHabitat(1, zebras, { meters: metersAt(T0, 1, { water: 0.1, cuddle: 0.1, feed: 0.3 }) });
    expect(careBubbleOf(h, T0)).toMatchObject({ care: 'water', bonus: false });
  });

  it('no bubble in a habitat without animals', () => {
    const h = testHabitat(1, [], { meters: metersAt(T0, 0) });
    expect(careBubbleOf(h, T0)).toBeNull();
  });

  it('tells how full the emptiest meter is', () => {
    const h = testHabitat(1, zebras, { meters: metersAt(T0, 1, { water: 0.15, feed: 0.05 }) });
    expect(careBubbleOf(h, T0)?.fullness).toBeCloseTo(0.05);
  });

  it('marks a running bonus', () => {
    const h = testHabitat(1, zebras, { meters: metersAt(T0, 1, { groom: 0.2 }), careBonusUntil: T0 + 1000 });
    expect(careBubbleOf(h, T0)).toMatchObject({ care: 'groom', bonus: true });
  });
});

describe('iconBubbles', () => {
  // The later the id, the emptier the meter.
  const bubbles = Array.from({ length: MAX_ICON_BUBBLES + 2 }, (_, i) => ({ id: i, fullness: 0.4 - i * 0.01 }));

  it('keeps the icon of the emptiest habitats at the starting zoom and farther out', () => {
    for (const share of [1, 0.6]) {
      const icons = iconBubbles(bubbles, bubbleZoom(share));
      expect(icons.size).toBe(MAX_ICON_BUBBLES);
      expect([icons.has(0), icons.has(1), icons.has(2)]).toEqual([false, false, true]);
    }
  });

  it('shows every icon when zoomed in, or when there are few', () => {
    expect(iconBubbles(bubbles, bubbleZoom(2)).size).toBe(bubbles.length);
    expect(iconBubbles(bubbles.slice(0, 3), bubbleZoom(1)).size).toBe(3);
  });
});

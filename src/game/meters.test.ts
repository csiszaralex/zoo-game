import { describe, expect, it } from 'vitest';
import { getSpecies } from '../data';
import { careStockNeed, fullness, isUrgentStep, meterStep } from './meters';

const DRAIN = 1000;

describe('fullness', () => {
  it('fullness is 1 right after filling and 0 after drainMs', () => {
    expect(fullness({ lastFilledAt: 5000 }, DRAIN, 5000)).toBe(1);
    expect(fullness({ lastFilledAt: 5000 }, DRAIN, 5000 + DRAIN)).toBe(0);
    expect(fullness({ lastFilledAt: 5000 }, DRAIN, 5000 + 10 * DRAIN)).toBe(0);
  });

  it('fullness is 0.5 at half of drainMs', () => {
    expect(fullness({ lastFilledAt: 0 }, DRAIN, DRAIN / 2)).toBe(0.5);
  });

  it('fullness clamps to 1 when now is before lastFilledAt', () => {
    expect(fullness({ lastFilledAt: 5000 }, DRAIN, 1000)).toBe(1);
  });
});

describe('careStockNeed', () => {
  it('scales with emptiness', () => {
    const zebra = getSpecies('zebra');
    expect(zebra.feedUnits).toBe(2);
    expect(careStockNeed(zebra, 2, 'feed', 1)).toEqual({ item: 'grass', units: 4 });
    expect(careStockNeed(zebra, 2, 'feed', 0.5)).toEqual({ item: 'grass', units: 2 });
    expect(careStockNeed(zebra, 2, 'feed', 0.2)).toEqual({ item: 'grass', units: 1 });
    expect(careStockNeed(zebra, 2, 'water', 0.5)).toEqual({ item: 'water', units: 2 });
    expect(careStockNeed(zebra, 2, 'groom', 1)).toBeNull();
  });
});

describe('meterStep', () => {
  it('rounds the fullness up to fifths: 0 only when empty, 5 only while no care is possible yet', () => {
    expect([0, 0.01, 0.2, 0.21, 0.4, 0.41, 0.8, 0.89, 0.91, 1].map(meterStep)).toEqual([0, 1, 1, 2, 2, 3, 4, 4, 5, 5]);
  });
  it('calls steps 0 to 2 urgent: 40% full or less', () => {
    expect([0, 1, 2, 3, 5].map(isUrgentStep)).toEqual([true, true, true, false, false]);
  });
});

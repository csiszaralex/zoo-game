import { describe, expect, it } from 'vitest';
import { countUpValue } from './countUp';

describe('countUpValue', () => {
  it('starts at the old value and ends on the new one', () => {
    expect(countUpValue(100, 400, 0, 600)).toBe(100);
    expect(countUpValue(100, 400, 600, 600)).toBe(400);
    expect(countUpValue(100, 400, 5000, 600)).toBe(400);
  });

  it('moves the whole way in one direction, in whole coins, faster at the start', () => {
    const steps = [0, 100, 200, 300, 400, 500, 600].map((ms) => countUpValue(1000, 0, ms, 600));
    for (let i = 1; i < steps.length; i++) expect(steps[i]!).toBeLessThanOrEqual(steps[i - 1]!);
    for (const v of steps) expect(Number.isInteger(v)).toBe(true);
    // Eased out: past the middle of the way at the middle of the time.
    expect(countUpValue(0, 1000, 300, 600)).toBeGreaterThan(500);
  });
});

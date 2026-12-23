import { describe, expect, it } from 'vitest';
import { findStableTable, tableDrift } from './fixedPoint';

const OPTIONS = { tolerance: 0.05, maxRounds: 40 };

describe('tableDrift', () => {
  it('gives the level that is off the most, and by how much', () => {
    expect(tableDrift([100, 110, 190], [100, 100, 200])).toEqual({ share: expect.closeTo(0.1), level: 2 });
  });

  it('goes on flat after the end of the shorter table', () => {
    expect(tableDrift([100, 100, 150], [100])).toEqual({ share: 0.5, level: 3 });
    expect(tableDrift([100], [100, 100, 200])).toEqual({ share: 0.5, level: 3 });
  });
});

describe('findStableTable', () => {
  it('stops at once, with the table it was given, when the measurement agrees with it', async () => {
    const rounds: number[] = [];
    const r = await findStableTable([100, 101], (t) => t.map((v) => v * 1.01), { ...OPTIONS, onRound: (x) => rounds.push(x.round) });
    expect(r).toEqual({ converged: true, table: [100, 101] });
    expect(rounds).toEqual([1]);
  });

  it('takes the measured table after the first round, however far it is', async () => {
    expect(await findStableTable([5], () => [100], OPTIONS)).toEqual({ converged: true, table: [100] });
  });

  it('settles between two tables that measure each other', async () => {
    // Above 100 it measures 80, up to 100 it measures 120, and close to 100 it agrees.
    const measure = (t: readonly number[]) => t.map((v) => (Math.abs(v - 100) < 4 ? v : v > 100 ? 80 : 120));
    const r = await findStableTable([120], measure, OPTIONS);
    expect(r.converged).toBe(true);
    expect(r.table[0]).toBeCloseTo(100, 0);
  });

  it('settles on the mean of a measurement that jumps around it', async () => {
    // 12% up and down in an irregular order: following the last measurement would never agree with the next one.
    const jumps = [1, 1, -1, 1, -1, -1, 1, -1];
    const averages: number[] = [];
    let i = 0;
    await findStableTable([50], () => [100 + 12 * (jumps[i++ % jumps.length] as number)], {
      tolerance: 0.001,
      maxRounds: 40,
      onRound: (x) => averages.push(x.next?.[0] ?? 0),
    });
    for (const a of averages.slice(16)) expect(Math.abs(a - 100)).toBeLessThan(3);
  });

  it('gives the closest table when it runs out of rounds', async () => {
    // Never agrees: always half as much again, except at 100, where it is 10% off.
    const measure = (t: readonly number[]) => t.map((v) => (v === 100 ? 110 : v * 1.5));
    expect(await findStableTable([100], measure, { ...OPTIONS, maxRounds: 5 })).toEqual({ converged: false, table: [100] });
  });
});

import { describe, expect, it } from 'vitest';
import { HOUR_MS } from '../data';
import { MEASURED_XP_PER_ACTIVE_MINUTE } from '../data/xpTable';
import { measuredXpTable } from './calibrate';
import { REFERENCE_PLAYER, SIM_EPOCH, simulateDetailed, type LevelRecord } from './referencePlayer';

const DAY_H = 24;
const result = simulateDetailed(REFERENCE_PLAYER);

describe('reference player balance (spec: Előrehaladás)', () => {
  const records: LevelRecord[] = result.levels;
  const endAt = SIM_EPOCH + REFERENCE_PLAYER.days * DAY_H * HOUR_MS;

  it('every level takes at most 2 calendar days', () => {
    for (const r of records) expect(r.calendarHours, `level ${r.level}`).toBeLessThanOrEqual(2 * DAY_H);
    // The level still open when the simulation ends must not have stalled either.
    const last = records.at(-1);
    const openSince = last ? last.reachedAt + last.calendarHours * HOUR_MS : SIM_EPOCH;
    expect((endAt - openSince) / HOUR_MS).toBeLessThanOrEqual(2 * DAY_H);
  });

  it('levels 1-9 take at most 15 active minutes each', () => {
    for (const r of records.filter((x) => x.level <= 9)) {
      expect(r.activeMinutes, `level ${r.level}`).toBeLessThanOrEqual(15);
    }
  });

  it('levels 10+ take between 20 and 45 active minutes each', () => {
    const late = records.filter((x) => x.level >= 10);
    expect(late.length).toBeGreaterThan(0);
    for (const r of late) {
      expect(r.activeMinutes, `level ${r.level}`).toBeGreaterThanOrEqual(20);
      expect(r.activeMinutes, `level ${r.level}`).toBeLessThanOrEqual(45);
    }
  });

  it('reaches at least level 15 in 60 days', () => {
    expect(REFERENCE_PLAYER.days).toBe(60);
    const reached = (records.at(-1)?.level ?? 0) + 1;
    expect(reached).toBeGreaterThanOrEqual(15);
  });
});

// Economy target (controller's ruling, the spec gives no numbers): coins stay a real constraint
// while there is phase-1 content to buy. Coins piling up after the last upgrade is accepted for
// phase 1; phase 4 adds expansions as the sink.
describe('reference player economy', () => {
  const { milestones } = result;

  it('the layout is not full before level 8', () => {
    expect(milestones.layoutFullLevel).toBeDefined();
    expect(milestones.layoutFullLevel as number).toBeGreaterThanOrEqual(8);
  });

  it('the player fields wolves by day 21', () => {
    const wolfAt = milestones.firstFielded.get('wolf');
    expect(wolfAt).toBeDefined();
    expect(((wolfAt as number) - SIM_EPOCH) / (DAY_H * HOUR_MS)).toBeLessThanOrEqual(21);
  });

  it('coins at the moment the last upgrade is done are below 50_000', () => {
    expect(milestones.lastUpgrade).toBeDefined();
    expect(milestones.lastUpgrade?.coins as number).toBeLessThan(50_000);
  });
});

describe('xp table', () => {
  it('the committed xp table is fresh', () => {
    // Fails when data changed without `pnpm simulate --calibrate`. Both tables are flat after their last entry.
    const measured = measuredXpTable(result.sessions);
    const committed = MEASURED_XP_PER_ACTIVE_MINUTE;
    const at = (t: readonly number[], l: number): number => t[Math.min(l, t.length) - 1] as number;
    for (let l = 1; l <= Math.max(measured.length, committed.length); l++) {
      expect(Math.abs(at(committed, l) / at(measured, l) - 1), `level ${l}`).toBeLessThanOrEqual(0.01);
    }
  });
});

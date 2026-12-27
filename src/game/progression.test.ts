import { describe, expect, it } from 'vitest';
import { ALL_AREAS, AREA_VISITORS, LEVEL_UP_PREMIUM, expectedXpPerActiveMinute, habitatXpPerMinuteAt, levelUpCoins, targetMinutes } from '../data';
import { createNewGame } from './newGame';
import { MEASURED_XP_PER_ACTIVE_MINUTE } from '../data/xpTable';
import { addXp, xpToNext } from './progression';

const base = () => createNewGame(0, 'p1', 1);

describe('xpToNext', () => {
  it('is non-decreasing for levels 1..500', () => {
    for (let l = 1; l < 500; l++) expect(xpToNext(l + 1)).toBeGreaterThanOrEqual(xpToNext(l));
  });
  // The late levels may grow only as the design makes them grow: a full habitat's XP a minute (the species value
  // curve) times the level's target minutes, with 30% to spare for the measured table and for the births, whose XP the
  // curve does not hold (at most 25% measured, at level 27; Alex, 2026-12-27; 10% before births paid more; this replaced
  // a straight 5%-a-level bound, which the 4%-a-level species curve and the longer late levels outgrow by design).
  // Each area opened below the level adds its share of habitats, a seventh of the plot's (AREA_VISITORS; Alex, 2026-12-26).
  it('growth after level 20 stays within the species value curve, the target minutes and the areas', () => {
    const areas = (l: number) => ALL_AREAS.filter((a) => a.unlockLevel < l).length;
    const designed = (l: number) => habitatXpPerMinuteAt(l) * targetMinutes(l) * (1 + AREA_VISITORS * areas(l));
    for (let l = 20; l <= MEASURED_XP_PER_ACTIVE_MINUTE.length; l++) {
      expect(xpToNext(l), `level ${l}`).toBeLessThanOrEqual(xpToNext(20) * (designed(l) / designed(20)) * 1.3);
    }
  });
  // Past the measured table the XP a minute stays at its last entry and the target minutes are already flat, so the
  // requirement stops growing there.
  it('is flat after the measured table', () => {
    const last = MEASURED_XP_PER_ACTIVE_MINUTE.length;
    for (let l = last; l < 500; l++) expect(xpToNext(l + 1), `level ${l + 1}`).toBe(xpToNext(last));
  });
  it('equals expected xp per minute times target minutes', () => {
    expect(xpToNext(3)).toBe(Math.round(expectedXpPerActiveMinute(3) * targetMinutes(3)));
    expect(targetMinutes(1)).toBe(3);
    expect(targetMinutes(10)).toBe(30);
  });
  it('late levels grow from 30 at level 15 to 45 at level 30', () => {
    expect([targetMinutes(9), targetMinutes(15), targetMinutes(20), targetMinutes(30), targetMinutes(40)]).toEqual([11, 30, 35, 45, 45]);
  });
});

describe('addXp', () => {
  it('crossing two thresholds emits two levelUp events and grants 2*LEVEL_UP_PREMIUM', () => {
    const s = base();
    const amount = xpToNext(1) + xpToNext(2);
    const r = addXp(s, amount);
    expect(r.state.level).toBe(s.level + 2);
    expect(r.events).toHaveLength(2);
    expect(r.events.every((e) => e.type === 'levelUp')).toBe(true);
    expect(r.state.premium).toBe(s.premium + 2 * LEVEL_UP_PREMIUM);
    expect(r.state.coins).toBe(s.coins + levelUpCoins(1) + levelUpCoins(2));
  });
  it('keeps the remainder xp after leveling', () => {
    const s = base();
    const r = addXp(s, xpToNext(1) + 7);
    expect(r.state.level).toBe(2);
    expect(r.state.xp).toBe(7);
  });
  it('adds below the threshold without leveling', () => {
    const r = addXp(base(), 1);
    expect(r.state.level).toBe(1);
    expect(r.state.xp).toBe(1);
    expect(r.events).toEqual([]);
  });
  it('amount 0 returns the same state, negative throws', () => {
    const s = base();
    expect(addXp(s, 0)).toEqual({ state: s, events: [] });
    expect(() => addXp(s, -1)).toThrow();
  });
});

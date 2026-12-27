import { describe, expect, it } from 'vitest';
import { ALL_SPECIES, HOUR_MS, SPECIES_WITH_MODEL, targetMinutes, type SpeciesDef } from '../data';
import { CALIBRATION_SEEDS } from './calibrate';
import { REFERENCE_PLAYER, SIM_EPOCH, simulateDetailed, type SimResult } from './referencePlayer';

// How long the levels take (spec: Előrehaladás). Apart from balance.test.ts so that the two run side by side.

const DAY_H = 24;
/** One session of the reference player: its active minutes come in whole sessions. */
const SESSION_MINUTES = Math.max(...REFERENCE_PLAYER.sessions.map((x) => x.minutes));
const endAt = SIM_EPOCH + REFERENCE_PLAYER.days * DAY_H * HOUR_MS;

const runsWith = (species: readonly SpeciesDef[]): SimResult[] => CALIBRATION_SEEDS.map((seed) => simulateDetailed({ ...REFERENCE_PLAYER, seed, species }));

/** The longest a level took, in days, the one still open when the run ends included. */
function longestLevelDays({ levels }: SimResult): number {
  const last = levels.at(-1);
  const openSince = last ? last.reachedAt + last.calendarHours * HOUR_MS : SIM_EPOCH;
  return Math.max((endAt - openSince) / HOUR_MS, ...levels.map((l) => l.calendarHours)) / DAY_H;
}

/**
 * Up to this level the target time is only two or three sessions long, so the mean of three runs swings by up to 15
 * minutes from one set of seeds to the next (level 10: 16.7 to 32 minutes over eight sets of three). These levels are
 * measured on EARLY_SEEDS, in runs that stop after EARLY_DAYS. Over 24 seeds levels 12 and 17 are the fastest against
 * their target: 17.5 minutes of 30, and 20.0 of 32.
 */
const EARLY_LEVELS = 20;
const EARLY_DAYS = 14;
const EARLY_SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);

const earlyRunsWith = (species: readonly SpeciesDef[]): SimResult[] => EARLY_SEEDS.map((seed) => simulateDetailed({ ...REFERENCE_PLAYER, days: EARLY_DAYS, seed, species }));

/** The per-level bounds of the spec: `runs` is one full run per CALIBRATION_SEEDS seed, `early` one short run per EARLY_SEEDS seed. */
function levelBounds(runs: readonly SimResult[], early: readonly SimResult[]): void {
  it('every level takes at most 2 calendar days', () => {
    for (const run of runs) expect(longestLevelDays(run)).toBeLessThanOrEqual(2);
  });

  // On average, as levels 10 to 20 below: one session more doubles such a short level in a single run. Measured 13.2
  // minutes for level 9, the slowest (7 to 24 in the runs).
  it('levels 1-9 take at most 15 active minutes each on average', () => {
    for (let level = 1; level <= 9; level++) {
      const mean = early.reduce((sum, r) => sum + r.levels[level - 1]!.activeMinutes, 0) / early.length;
      expect(mean, `level ${level}`).toBeLessThanOrEqual(15);
    }
  });

  // Each late level against its own target (targetMinutes: 30, growing from level 15 to 45 at level 30), within one
  // session (12 minutes): the reference player's minutes come in whole sessions (Alex, plan breeding-4 Task 4). The mean
  // of the runs, like the xp table: in a single run a level can fall inside the day's first, richest session alone.
  it(`levels 10+ take their target active minutes on average, within ${SESSION_MINUTES} minutes`, () => {
    const shortest = Math.min(...runs.map((r) => r.levels.length));
    expect(shortest).toBeGreaterThan(EARLY_LEVELS);
    for (let level = 10; level <= shortest; level++) {
      const measured = level <= EARLY_LEVELS ? early : runs;
      const mean = measured.reduce((sum, r) => sum + r.levels[level - 1]!.activeMinutes, 0) / measured.length;
      expect(Math.abs(mean - targetMinutes(level)), `level ${level}: ${mean.toFixed(1)} min`).toBeLessThanOrEqual(SESSION_MINUTES);
    }
  });

  it('reaches at least level 15 in 60 days', () => {
    expect(REFERENCE_PLAYER.days).toBe(60);
    for (const run of runs) expect(run.final.level).toBeGreaterThanOrEqual(15);
  });
}

const all = runsWith(ALL_SPECIES);
const allEarly = earlyRunsWith(ALL_SPECIES);
describe('reference player balance (spec: Előrehaladás)', () => {
  levelBounds(all, allEarly);
});

// The runs above and the xp table (pnpm simulate --calibrate) use the full design content (ALL_SPECIES). The player can
// buy only the species that have a model, so the same bounds must hold for that content too. While every species has a
// model the two are the same runs.
describe('reference player balance with only the species that have a model (same per-level bounds)', () => {
  const same = SPECIES_WITH_MODEL.length === ALL_SPECIES.length && SPECIES_WITH_MODEL.every((s, i) => s === ALL_SPECIES[i]);
  levelBounds(same ? all : runsWith(SPECIES_WITH_MODEL), same ? allEarly : earlyRunsWith(SPECIES_WITH_MODEL));
});

describe('a player who comes once a day (E5)', () => {
  // Measured on seeds 1 to 3: level 35 on day 60 and 3 days for the slowest level; level 31 or 32 before the first care of
  // the day paid double (FIRST_CARE_OF_DAY_FACTOR).
  const once = simulateDetailed({ ...REFERENCE_PLAYER, sessions: [REFERENCE_PLAYER.sessions.at(-1)!] });

  it('reaches level 34 in 60 days', () => expect(once.final.level).toBeGreaterThanOrEqual(34));
  it('waits at most 3 days for a level', () => expect(longestLevelDays(once)).toBeLessThanOrEqual(3));
});

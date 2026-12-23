import { REFERENCE_PLAYER, simulateDetailed, type SessionRecord, type SimOptions } from './referencePlayer';

/**
 * XP per active minute per level, measured from whole sessions: each session's XP per minute
 * counts for every level the session spent time at, weighted by those minutes. Whole sessions are
 * used because the income is front-loaded (meters drain between sessions, so the first step of a
 * session pays the most); a per-level ratio would swing with where a level-up falls inside a
 * session. The minute weighting keeps the measurement continuous: a level boundary that moves by
 * a step moves a step's weight, where attributing a whole session to its start level would jump
 * (levels 1-9 are shorter than a session, and a session's start could flip between two of them).
 * Levels no session spent time at are interpolated linearly. The result is made non-decreasing from
 * below (each level takes the minimum of its own and every later level's rate), so a noisy spike
 * never makes a level slower than its target; levels can only come out faster. The tail that stays
 * within `flatTolerance` of the last value is cut (the curve is flat there).
 * Index 0 is level 1.
 */
export function measuredXpTable(sessions: readonly SessionRecord[], flatTolerance = 0.02): number[] {
  const xp = new Map<number, number>();
  const minutes = new Map<number, number>();
  // The highest level is the one still open when the run ends: too few sessions to measure it.
  const top = Math.max(...sessions.map((s) => s.level));
  for (const s of sessions.length > 1 ? sessions.filter((x) => x.level < top) : sessions) {
    for (const [level, m] of s.levelMinutes) {
      if (sessions.length > 1 && level >= top) continue;
      xp.set(level, (xp.get(level) ?? 0) + (s.xp * m) / s.minutes);
      minutes.set(level, (minutes.get(level) ?? 0) + m);
    }
  }
  const known = [...minutes.keys()].sort((a, b) => a - b).map((l) => ({ l, rate: (xp.get(l) ?? 0) / (minutes.get(l) ?? 1) }));
  const first = known[0];
  const last = known.at(-1);
  if (!first || !last) throw new Error('measuredXpTable: no sessions');

  const table: number[] = [];
  let k = 0;
  for (let l = 1; l <= last.l; l++) {
    while (k + 1 < known.length && (known[k + 1] as { l: number }).l <= l) k++;
    const a = known[k] as { l: number; rate: number };
    const b = known[k + 1];
    const rate = l <= a.l || !b ? a.rate : a.rate + ((b.rate - a.rate) * (l - a.l)) / (b.l - a.l);
    table.push(rate);
  }
  // The flat value continues forever: never let the single last level set it above its predecessor.
  if (table.length > 1) table[table.length - 1] = Math.min(table.at(-1) as number, table.at(-2) as number);
  for (let i = table.length - 2; i >= 0; i--) table[i] = Math.min(table[i] as number, table[i + 1] as number);
  const final = table.at(-1) as number;
  let end = table.length;
  while (end > 1 && (table[end - 2] as number) >= final * (1 - flatTolerance)) end--;
  const trimmed = table.slice(0, end);
  trimmed[end - 1] = final;
  return trimmed.map((r) => Math.round(r * 10) / 10);
}

/**
 * Seeds of the reference player runs the xp table is measured on. One run decides discretely (which species, how many
 * habitats of one species); the runs of several seeds together describe the typical player. The table still jumps from
 * one measurement to the next, which findStableTable (fixedPoint.ts) averages out.
 */
export const CALIBRATION_SEEDS: readonly number[] = [1, 2, 3];

/**
 * The committed xp table is fresh while no level's measured rate is off it by more than this share (balance.test.ts).
 * Not tighter, because the measurement itself jumps: half a percent of change in the table moves many levels by
 * several percent (#72). The level times have their own bounds in the balance tests.
 */
export const XP_TABLE_TOLERANCE = 0.1;

/**
 * The sessions of one reference player run that the table is measured on: its last, still open level is left out, and so
 * is a new game's head start (SimOptions.headStart), which would make the first levels much longer.
 */
export function calibrationSessions(seed: number, opts: SimOptions = REFERENCE_PLAYER): SessionRecord[] {
  const run = simulateDetailed({ ...opts, seed, headStart: false }).sessions;
  const top = Math.max(...run.map((s) => s.level));
  // The minutes a session spent at the run's open level are dropped with it (its XP share goes with them).
  return run
    .filter((s) => s.level < top)
    .map((s) => {
      const kept = new Map([...s.levelMinutes].filter(([level]) => level < top));
      const minutes = [...kept.values()].reduce((sum, m) => sum + m, 0);
      return { ...s, xp: (s.xp * minutes) / s.minutes, minutes, levelMinutes: kept };
    });
}

/**
 * The xp table measured on one reference player run per CALIBRATION_SEEDS seed. `pnpm simulate --calibrate` measures
 * the same, one process per seed; the freshness test compares against it.
 */
export function referenceXpTable(opts: SimOptions = REFERENCE_PLAYER): number[] {
  return measuredXpTable(CALIBRATION_SEEDS.flatMap((seed) => calibrationSessions(seed, opts)));
}

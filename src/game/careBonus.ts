import { CARE_BONUS_THRESHOLD, CARE_TYPES, getSpecies } from '../data';
import { fullness } from './meters';
import type { HabitatObj } from './types';

// The care bonus (spec docs/superpowers/specs/2026-12-11-care-design.md "Bónusz"): a care that leaves every meter of a
// habitat at least CARE_BONUS_THRESHOLD full raises its attractiveness by CARE_BONUS_FACTOR for CARE_BONUS_MS. The care
// command starts or extends it, advanceTime ends it (src/game/time.ts), attractivenessOf applies it.

/**
 * Whether `h`'s care bonus counts at `at`. It still counts at the instant it ends: admissionsSince values a stretch at
 * its end, so the stretch advanceTime settles at careBonusUntil must be paid with the bonus.
 */
export function careBonusActive(h: HabitatObj, at: number): boolean {
  return h.careBonusUntil > 0 && at <= h.careBonusUntil;
}

/** Whether `h` has animals and every one of its meters is at least CARE_BONUS_THRESHOLD full at `now`. */
export function earnsCareBonus(h: HabitatObj, now: number): boolean {
  const first = h.animals[0];
  if (!first) return false;
  const { drainMs } = getSpecies(first.speciesId);
  return CARE_TYPES.every((c) => fullness(h.meters[c], drainMs[c], now) >= CARE_BONUS_THRESHOLD);
}

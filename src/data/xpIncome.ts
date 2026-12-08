import { MEASURED_XP_PER_ACTIVE_MINUTE } from './xpTable';

/**
 * Expected XP per active minute at a level: what the reference player (src/sim/referencePlayer.ts,
 * REFERENCE_PLAYER) actually earns per session minute at that level, measured by the simulator over one run per
 * CALIBRATION_SEEDS seed (referenceXpTable in src/sim/calibrate.ts). Regenerate with `pnpm simulate --calibrate` after
 * changing species, habitats, shops or the economy. Non-decreasing, and flat after the last
 * entry: from there on the measured rate stays within 2% (measuredXpTable trims that tail).
 */
export function expectedXpPerActiveMinute(level: number): number {
  const table = MEASURED_XP_PER_ACTIVE_MINUTE;
  const i = Math.min(Math.max(1, Math.floor(level)), table.length) - 1;
  return table[i] as number;
}

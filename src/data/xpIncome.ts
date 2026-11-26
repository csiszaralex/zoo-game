import { ASSUMED_ACTIVE_HABITATS } from './balance';
import { ALL_SPECIES } from './species';
import type { SpeciesDef } from './types';

// Lives apart from balance.ts because species.ts imports balance.ts (resaleOf): importing species there would be circular.

/** XP per minute from one fully cared-for habitat: each care repeats once per drain cycle. */
function habitatXpPerMinute(s: SpeciesDef): number {
  const perAnimal = (Object.keys(s.xp) as (keyof SpeciesDef['xp'])[]).reduce(
    (sum, care) => sum + s.xp[care] / (s.drainMs[care] / 60_000),
    0,
  );
  return perAnimal * s.maxAdults;
}

/**
 * Estimated XP per active minute at a level: the best habitat among species unlocked by then,
 * times ASSUMED_ACTIVE_HABITATS. Monotone (max over a growing set), flat once all species are unlocked.
 * Initial shape, Task 8 recalibrates it with the simulator.
 */
export function expectedXpPerActiveMinute(level: number): number {
  const best = Math.max(0, ...ALL_SPECIES.filter((s) => s.unlockLevel <= level).map(habitatXpPerMinute));
  return best * ASSUMED_ACTIVE_HABITATS;
}

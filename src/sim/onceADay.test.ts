import { describe, expect, it } from 'vitest';
import { REFERENCE_PLAYER, longestLevelDays, simulateDetailed } from './referencePlayer';

describe('a player who comes once a day (E5)', () => {
  // Measured on seeds 1 to 3: level 35 on day 60 and 3 days for the slowest level; level 31 or 32 before the first care of
  // the day paid double (FIRST_CARE_OF_DAY_FACTOR).
  const once = simulateDetailed({ ...REFERENCE_PLAYER, sessions: [REFERENCE_PLAYER.sessions.at(-1)!] });

  it('reaches level 34 in 60 days', () => expect(once.final.level).toBeGreaterThanOrEqual(34));
  it('waits at most 3 days for a level', () => expect(longestLevelDays(once, REFERENCE_PLAYER.days)).toBeLessThanOrEqual(3));
});

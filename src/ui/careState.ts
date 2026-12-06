import type { CommandResult } from '../game';

/**
 * How a care button reads: it can be done now (`ready`), the meter does not need it yet (`notNeeded`), or the stock or
 * the coins for it are missing (`short`), which the player can fix, so it stands out.
 */
export type CareState = 'ready' | 'notNeeded' | 'short';

export function careState(result: CommandResult): CareState {
  if (result.ok) return 'ready';
  return result.error === 'notEnoughStock' || result.error === 'notEnoughCoins' ? 'short' : 'notNeeded';
}

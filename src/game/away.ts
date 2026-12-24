import { PLAYED_AT_STEP_MS } from '../data';
import type { GameState } from './types';

// Being away: nothing tells the game that the player left, so it is the time since they were last seen playing
// (GameState.playedAt). The same rule covers a closed game, a hidden tab (App does not tick there) and a sleeping computer.

/** How long the player was away at `now`; 0 when the save does not know, or the clock went back. */
export function awayMs(state: GameState, now: number): number {
  return state.playedAt === 0 ? 0 : Math.max(0, now - state.playedAt);
}

/**
 * Notes that the player is here at `now`, at most once every PLAYED_AT_STEP_MS: between two notes the same state object
 * comes back, so an idle game is not saved at every tick.
 */
export function markPlayed(state: GameState, now: number): GameState {
  const since = now - state.playedAt;
  return since >= 0 && since < PLAYED_AT_STEP_MS ? state : { ...state, playedAt: now };
}

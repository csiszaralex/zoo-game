import { describe, expect, it } from 'vitest';
import { HOUR_MS, PLAYED_AT_STEP_MS } from '../data';
import { awayMs, markPlayed } from './away';
import { createNewGame } from './newGame';

const T0 = 1_000_000;
const game = createNewGame(T0, 'p1', 1);

describe('being away', () => {
  it('is the time since the player was last seen', () => {
    expect(awayMs(game, T0)).toBe(0);
    expect(awayMs(game, T0 + 9 * HOUR_MS)).toBe(9 * HOUR_MS);
  });

  it('is nothing for a save that does not know it, and for a clock set back', () => {
    expect(awayMs({ ...game, playedAt: 0 }, T0)).toBe(0);
    expect(awayMs(game, T0 - HOUR_MS)).toBe(0);
  });

  it('is noted at most once a step, and again when the clock was set back', () => {
    expect(markPlayed(game, T0 + PLAYED_AT_STEP_MS - 1)).toBe(game);
    expect(markPlayed(game, T0 + PLAYED_AT_STEP_MS).playedAt).toBe(T0 + PLAYED_AT_STEP_MS);
    expect(markPlayed(game, T0 - 1).playedAt).toBe(T0 - 1);
  });
});

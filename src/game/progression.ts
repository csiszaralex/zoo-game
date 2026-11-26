import { LEVEL_UP_PREMIUM, expectedXpPerActiveMinute, levelUpCoins, targetMinutes } from '../data';
import type { GameEvent } from './commands';
import type { GameState } from './types';

export function xpToNext(level: number): number {
  return Math.round(expectedXpPerActiveMinute(level) * targetMinutes(level));
}

export function addXp(state: GameState, amount: number): { state: GameState; events: GameEvent[] } {
  if (amount < 0) throw new Error(`addXp: negative amount ${amount}`);
  if (amount === 0) return { state, events: [] };
  let { xp, level, coins, premium } = state;
  const events: GameEvent[] = [];
  xp += amount;
  while (xp >= xpToNext(level)) {
    xp -= xpToNext(level);
    const gained = levelUpCoins(level);
    level += 1;
    coins += gained;
    premium += LEVEL_UP_PREMIUM;
    events.push({ type: 'levelUp', level, coins: gained, premium: LEVEL_UP_PREMIUM });
  }
  return { state: { ...state, xp, level, coins, premium }, events };
}

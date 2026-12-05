import { unlocksAt, type Unlock } from '../data';

/** One or more level-ups shown together: the levels fromLevel..toLevel were reached, with these summed rewards. */
export interface LevelUpSummary {
  fromLevel: number;
  toLevel: number;
  coins: number;
  premium: number;
}

/** Adds a levelUp event to the summary on screen, or starts one. */
export function addLevelUp(
  prev: LevelUpSummary | null,
  e: { level: number; coins: number; premium: number },
): LevelUpSummary {
  if (!prev) return { fromLevel: e.level, toLevel: e.level, coins: e.coins, premium: e.premium };
  return { ...prev, toLevel: e.level, coins: prev.coins + e.coins, premium: prev.premium + e.premium };
}

/** What the levels of the summary unlocked, level by level (unlocksAt). */
export function summaryUnlocks(s: LevelUpSummary): Unlock[] {
  const levels = Array.from({ length: s.toLevel - s.fromLevel + 1 }, (_, i) => s.fromLevel + i);
  return levels.flatMap(unlocksAt);
}

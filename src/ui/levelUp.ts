import { create } from 'zustand';
import { MAIN_BUILDING_LEVELS, unlocksAt, type Unlock } from '../data';
import { mainBuildingAt } from '../render/mainBuilding';
import type { GameEvent } from '../game';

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

/** The model the main building grew into on the levels of the summary, or null when it stayed as it was. */
export function summaryMainBuilding(s: LevelUpSummary): string | null {
  return MAIN_BUILDING_LEVELS.some((level) => level >= s.fromLevel && level <= s.toLevel) ? mainBuildingAt(s.toLevel).prop : null;
}

/** The level-up summary on screen (LevelUpDialog), or null while there is none. */
export const useLevelUpStore = create<{ summary: LevelUpSummary | null }>()(() => ({ summary: null }));

/** Game event listener: a levelUp joins the summary on screen (or opens one); other events are ignored. */
export function recordLevelUp(e: GameEvent): void {
  if (e.type !== 'levelUp') return;
  useLevelUpStore.setState((s) => ({ summary: addLevelUp(s.summary, e) }));
}

/** Closes the level-up summary. */
export function dismissLevelUp(): void {
  useLevelUpStore.setState({ summary: null });
}

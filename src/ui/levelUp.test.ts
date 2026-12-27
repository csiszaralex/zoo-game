import { describe, expect, it } from 'vitest';
import { LAST_CONTENT_LEVEL, unlocksAt } from '../data';
import { defName } from '../i18n/t';
import { addLevelUp, dismissLevelUp, recordLevelUp, summaryMainBuilding, summaryUnlocks, useLevelUpStore } from './levelUp';

describe('level-up summary', () => {
  it('starts from one level-up', () => {
    expect(addLevelUp(null, { level: 5, coins: 150, premium: 1 })).toEqual({ fromLevel: 5, toLevel: 5, coins: 150, premium: 1 });
  });

  it('adds a further level-up: the highest level, summed rewards', () => {
    const first = addLevelUp(null, { level: 5, coins: 150, premium: 1 });
    expect(addLevelUp(first, { level: 6, coins: 175, premium: 1 })).toEqual({ fromLevel: 5, toLevel: 6, coins: 325, premium: 2 });
  });

  it('lists the unlocks of every level reached', () => {
    expect(summaryUnlocks({ fromLevel: 5, toLevel: 6, coins: 0, premium: 0 })).toEqual([...unlocksAt(5), ...unlocksAt(6)]);
  });
});

describe('level-up store', () => {
  it('gathers the level-up events until dismissed, and ignores other events', () => {
    recordLevelUp({ type: 'levelUp', level: 3, coins: 100, premium: 1 });
    recordLevelUp({ type: 'collected', target: 'main', coins: 40 });
    recordLevelUp({ type: 'levelUp', level: 4, coins: 125, premium: 1 });
    expect(useLevelUpStore.getState().summary).toEqual({ fromLevel: 3, toLevel: 4, coins: 225, premium: 2 });
    dismissLevelUp();
    expect(useLevelUpStore.getState().summary).toBeNull();
  });
});

describe('summaryMainBuilding', () => {
  const grown = (fromLevel: number, toLevel: number) => summaryMainBuilding({ fromLevel, toLevel, coins: 0, premium: 0 });

  it('shows the building only when one of the levels made it grow, the newest look at that', () => {
    expect([grown(9, 9), grown(10, 10), grown(11, 24), grown(24, 26), grown(9, 40)]).toEqual([null, 'main-building-2', null, 'main-building-3', 'main-building-4']);
  });
});

describe('unlock names', () => {
  it('every unlock of every level has a Hungarian name, not its raw id', () => {
    for (let level = 2; level <= LAST_CONTENT_LEVEL; level++) {
      for (const u of unlocksAt(level)) expect(defName(u.kind, u.id), `${u.kind}:${u.id}`).not.toBe(u.id);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { unlocksAt } from '../data';
import { addLevelUp, summaryUnlocks } from './levelUp';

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

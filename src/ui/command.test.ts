import { describe, expect, it } from 'vitest';
import { getShop, MINUTE_MS } from '../data';
import { createNewGame, type GameState } from '../game';
import { testPath } from '../game/testAnimal';
import { blockedReason, refusal } from './command';

describe('refusal', () => {
  const state: GameState = {
    ...createNewGame(0, 'p1', 1),
    objects: [testPath(1, 7, 13), { id: 2, kind: 'shop', x: 8, y: 13, defId: 'feedingStation', lastCollectedAt: 0 }],
  };
  const collect = { type: 'collect', target: 2 } as const;

  it('a collect that came too early says when, in the neutral tone', () => {
    const at = getShop('feedingStation').periodMs - 6 * MINUTE_MS;
    expect(refusal(state, collect, { error: 'nothingToCollect' }, at)).toEqual({ text: '6 perc múlva lesz mit begyűjteni.', tone: 'info' });
  });

  it('keeps the error where waiting does not help', () => {
    expect(refusal(state, collect, { error: 'notConnected' }, 0).tone).toBe('error');
    expect(refusal(state, { type: 'collect', target: 'main' }, { error: 'nothingToCollect' }, 0)).toEqual({ text: 'Még nincs mit begyűjteni.', tone: 'error' });
  });
});

describe('blockedReason', () => {
  it('a lock says which level opens it', () => {
    expect(blockedReason(createNewGame(0, 'p1', 1), { type: 'buyArea', area: 'oldForest' }, 0)).toMatch(/\d+\. szinten nyílik meg/);
  });
});

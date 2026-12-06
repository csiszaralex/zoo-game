import { describe, expect, it } from 'vitest';
import { createNewGame } from '../game';
import { careState } from './careState';

describe('careState', () => {
  const state = createNewGame(0, 'p1', 1);
  it('ready on success, short when stock or coins are missing, not needed otherwise', () => {
    expect(careState({ ok: true, state, events: [] })).toBe('ready');
    expect(careState({ ok: false, error: 'notNeeded' })).toBe('notNeeded');
    expect(careState({ ok: false, error: 'notEnoughStock' })).toBe('short');
    expect(careState({ ok: false, error: 'notEnoughCoins' })).toBe('short');
    expect(careState({ ok: false, error: 'notFound' })).toBe('notNeeded');
  });
});

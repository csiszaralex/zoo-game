import 'fake-indexeddb/auto';
import { clear, set } from 'idb-keyval';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createNewGame } from './game';
import { SAVE_KEY } from './save/storage';
import { initGameStore, useGameStore } from './store/gameStore';
import { boot, startGame } from './boot';

beforeEach(async () => {
  await clear();
  // Node has a real navigator.locks: a lock taken by one test would be held for the rest of the run.
  vi.stubGlobal('navigator', {});
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('startGame', () => {
  it('seeds the store and reports no backup for a readable save', async () => {
    const saved = { ...createNewGame(1_000, 'saved', 1), coins: 4321 };
    await set(SAVE_KEY, JSON.stringify(saved));
    expect(await startGame()).toEqual({ kind: 'ready', corruptBackupKey: null });
    expect(useGameStore.getState().state).toEqual(saved);
  });

  it('reports the backup key of a corrupt save and starts a new game', async () => {
    await set(SAVE_KEY, '{not json');
    const r = await startGame();
    expect(r.kind).toBe('ready');
    if (r.kind !== 'ready') return;
    expect(r.corruptBackupKey).toMatch(/^save-corrupt-\d+$/);
    expect(useGameStore.getState().state.playerId).not.toBe('');
  });

  it('does not touch the store when another tab holds the lock', async () => {
    const before = { ...createNewGame(1_000, 'before', 1), coins: 1 };
    initGameStore(before, { schedule: () => {}, flush: async () => {}, cancel: () => {} });
    const request = vi.fn((_name: string, _opts: unknown, cb: (lock: Lock | null) => unknown) => {
      cb(null);
      return Promise.resolve();
    });
    vi.stubGlobal('navigator', { locks: { request } });
    expect(await startGame()).toEqual({ kind: 'locked' });
    expect(useGameStore.getState().state).toBe(before);
  });
});

describe('boot', () => {
  it('starts the game once per page and returns the same promise afterwards', async () => {
    const first = boot();
    const second = boot();
    expect(second).toBe(first);
    expect(await first).toEqual({ kind: 'ready', corruptBackupKey: null });
  });
});

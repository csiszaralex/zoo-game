import 'fake-indexeddb/auto';
import { clear, get, set } from 'idb-keyval';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SAVE_VERSION, createNewGame } from './game';
import { listCopies } from './save/copies';
import { SAVE_KEY } from './save/storage';
import { initGameStore, useGameStore } from './store/gameStore';
import { boot, bootNewGame, startGame } from './boot';

beforeEach(async () => {
  await clear();
  // Node has a real navigator.locks: a lock taken by one test would be held for the rest of the run.
  vi.stubGlobal('navigator', {});
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('startGame', () => {
  it('seeds the store and starts on a readable save', async () => {
    const saved = { ...createNewGame(1_000, 'saved', 1), coins: 4321 };
    await set(SAVE_KEY, JSON.stringify(saved));
    expect(await startGame()).toEqual({ kind: 'ready' });
    expect(useGameStore.getState().state).toEqual(saved);
  });

  it('leaves the store and the save alone when the save is unreadable, until a new game is asked for', async () => {
    const before = { ...createNewGame(1_000, 'before', 1), coins: 1 };
    initGameStore(before, { schedule: () => {}, flush: async () => {}, cancel: () => {} });
    await set(SAVE_KEY, '{not json');
    expect(await startGame()).toEqual({ kind: 'corrupt', raw: '{not json' });
    expect(useGameStore.getState().state).toBe(before);

    expect(await bootNewGame()).toEqual({ kind: 'ready' });
    expect(useGameStore.getState().state.playerId).not.toBe('before');
    expect((await listCopies()).map((s) => s.raw)).toEqual(['{not json']);
    // A later mount of the app (StrictMode, a hot update) finds the running game, not the recovery screen again.
    expect(await boot()).toEqual({ kind: 'ready' });
  });

  it('leaves the store and the save alone when a newer version of the game wrote it', async () => {
    const newer = JSON.stringify({ ...createNewGame(1_000, 'saved', 1), version: SAVE_VERSION + 1 });
    await set(SAVE_KEY, newer);
    expect(await startGame()).toEqual({ kind: 'newer', raw: newer });
    expect(await get(SAVE_KEY)).toBe(newer);
  });

  it('starts no new game when the unreadable save cannot be set aside', async () => {
    const before = { ...createNewGame(1_000, 'before', 1), coins: 1 };
    initGameStore(before, { schedule: () => {}, flush: async () => {}, cancel: () => {} });
    await set(SAVE_KEY, '{not json');
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('disk full', 'QuotaExceededError');
    });
    await expect(bootNewGame()).rejects.toThrow('disk full');
    vi.restoreAllMocks();
    expect(useGameStore.getState().state).toBe(before);
    expect(await get(SAVE_KEY)).toBe('{not json');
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
    expect(await first).toEqual({ kind: 'ready' });
  });
});

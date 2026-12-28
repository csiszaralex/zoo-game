import 'fake-indexeddb/auto';
import { clear, get, keys, set } from 'idb-keyval';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SAVE_VERSION, createNewGame } from '../game';
import type { GameState } from '../game';
import { testAnimal } from '../game/testAnimal';
import { SAVE_KEY, SAVE_RETRY_MS, acquireSingleTabLock, createDebouncedSaver, loadGame, saveGame, startOver, storedSave } from './storage';

const T0 = 1_000_000;
const NOW = 2_000_000;

beforeEach(async () => {
  await clear();
});

describe('loadGame / saveGame', () => {
  it('save then load returns an equal state', async () => {
    const s: GameState = { ...createNewGame(T0, 'p1', 42), coins: 777 };
    await saveGame(s);
    const r = await loadGame(NOW);
    expect(r).toEqual({ kind: 'loaded', state: s });
  });

  it('missing save returns kind new', async () => {
    const r = await loadGame(NOW);
    if (r.kind !== 'new') throw new Error(`expected a new game, got ${r.kind}`);
    expect(r.state.createdAt).toBe(NOW);
    expect(r.state.playerId).toMatch(/^[0-9a-f]{32}$/);
  });

  it('a new game starts on a page without https, where crypto.randomUUID is missing', async () => {
    const real = globalThis.crypto;
    vi.stubGlobal('crypto', { getRandomValues: (a: Uint8Array<ArrayBuffer>) => real.getRandomValues(a) });
    try {
      expect((await loadGame(NOW)).kind).toBe('new');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('storedSave gives the stored text as it is, or null without a save', async () => {
    expect(await storedSave()).toBeNull();
    await set(SAVE_KEY, '{not json');
    expect(await storedSave()).toBe('{not json');
  });

  it('invalid JSON returns kind corrupt with the raw text and writes nothing', async () => {
    await set(SAVE_KEY, '{not json');
    expect(await loadGame(NOW)).toEqual({ kind: 'corrupt', raw: '{not json' });
    expect(await keys()).toEqual([SAVE_KEY]);
    expect(await get(SAVE_KEY)).toBe('{not json');
  });

  it('a stored value that is no text comes back as readable JSON', async () => {
    await set(SAVE_KEY, { coins: 5 });
    expect(await loadGame(NOW)).toEqual({ kind: 'corrupt', raw: '{"coins":5}' });
  });

  it('starting over sets a schema-invalid save aside and never overwrites one set aside before', async () => {
    const bad = JSON.stringify({ ...createNewGame(T0, 'p1', 1), coins: 'x' });
    await set(SAVE_KEY, bad);
    expect((await loadGame(NOW)).kind).toBe('corrupt');
    expect((await startOver(NOW)).createdAt).toBe(NOW);
    expect(await get(`save-corrupt-${NOW}`)).toBe(bad);

    // The same raw value at the same timestamp reuses its backup.
    await startOver(NOW);
    expect(await keys()).toEqual([`save-corrupt-${NOW}`, SAVE_KEY]);

    // A different raw value at the same timestamp must not replace the existing backup: it gets a suffixed key.
    await set(SAVE_KEY, 'other garbage');
    await startOver(NOW);
    expect(await get(`save-corrupt-${NOW}`)).toBe(bad);
    expect(await get(`save-corrupt-${NOW}-1`)).toBe('other garbage');
    expect(await get(SAVE_KEY)).toBe('other garbage');
  });

  it('a save of a newer version is not taken for a broken one', async () => {
    const newer = JSON.stringify({ ...createNewGame(T0, 'p1', 1), version: SAVE_VERSION + 1, something: 'new' });
    await set(SAVE_KEY, newer);
    expect(await loadGame(NOW)).toEqual({ kind: 'newer', raw: newer });
    expect(await get(SAVE_KEY)).toBe(newer);
  });

  it('never writes a state with a number JSON cannot hold over the last good one', async () => {
    const good = createNewGame(T0, 'p1', 1);
    await saveGame(good);
    for (const coins of [NaN, Infinity]) await expect(saveGame({ ...good, coins })).rejects.toThrow('coins');
    expect(await loadGame(NOW)).toEqual({ kind: 'loaded', state: good });
  });

  it('a save with an unknown speciesId returns kind corrupt with the raw text', async () => {
    const meters = { feed: { lastFilledAt: T0 }, water: { lastFilledAt: T0 }, groom: { lastFilledAt: T0 }, cuddle: { lastFilledAt: T0 } };
    const bad = JSON.stringify({
      ...createNewGame(T0, 'p1', 1),
      objects: [{ id: 1, kind: 'habitat', x: 7, y: 11, defId: 'meadow', animals: [testAnimal(2, 'unicorn', 'f')], meters }],
      nextId: 3,
    });
    await set(SAVE_KEY, bad);
    expect(await loadGame(NOW)).toEqual({ kind: 'corrupt', raw: bad });
    expect(await get(SAVE_KEY)).toBe(bad);
  });
});

interface FakeLock {
  name: string;
  mode: 'exclusive';
}

/** Minimal LockManager: exclusive locks only, honours ifAvailable. */
function fakeLockManager() {
  const held = new Set<string>();
  return {
    request(name: string, options: { ifAvailable?: boolean }, cb: (lock: FakeLock | null) => unknown): Promise<unknown> {
      if (held.has(name)) {
        if (options.ifAvailable) return Promise.resolve(cb(null));
        return Promise.reject(new Error('fake lock manager does not queue'));
      }
      held.add(name);
      return Promise.resolve(cb({ name, mode: 'exclusive' })).finally(() => held.delete(name));
    },
  };
}

describe('acquireSingleTabLock', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('second acquireSingleTabLock call returns false while the first holds it', async () => {
    vi.stubGlobal('navigator', { locks: fakeLockManager() });
    expect(await acquireSingleTabLock()).toBe(true);
    expect(await acquireSingleTabLock()).toBe(false);
  });

  it('resolves true when navigator.locks is missing', async () => {
    vi.stubGlobal('navigator', {});
    expect(await acquireSingleTabLock()).toBe(true);
  });
});

describe('createDebouncedSaver', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounced saver writes once for several schedules within the delay', async () => {
    vi.useFakeTimers();
    const write = vi.fn(async (_s: GameState) => {});
    const saver = createDebouncedSaver(1000, write);
    const base = createNewGame(T0, 'p1', 1);
    saver.schedule({ ...base, coins: 1 });
    await vi.advanceTimersByTimeAsync(500);
    saver.schedule({ ...base, coins: 2 });
    await vi.advanceTimersByTimeAsync(500);
    saver.schedule({ ...base, coins: 3 });
    expect(write).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(write).toHaveBeenCalledOnce();
    expect(write.mock.calls[0]![0].coins).toBe(3);
  });

  it('flush writes the pending state immediately and is a no-op when nothing is pending', async () => {
    vi.useFakeTimers();
    const write = vi.fn(async (_s: GameState) => {});
    const saver = createDebouncedSaver(1000, write);
    await saver.flush();
    expect(write).not.toHaveBeenCalled();
    const s = { ...createNewGame(T0, 'p1', 1), coins: 5 };
    saver.schedule(s);
    await saver.flush();
    expect(write).toHaveBeenCalledExactlyOnceWith(s);
    await vi.advanceTimersByTimeAsync(5000);
    expect(write).toHaveBeenCalledOnce();
  });

  it('cancel drops the pending state without writing it', async () => {
    vi.useFakeTimers();
    const write = vi.fn(async (_s: GameState) => {});
    const saver = createDebouncedSaver(1000, write);
    saver.schedule(createNewGame(T0, 'p1', 1));
    saver.cancel();
    await vi.advanceTimersByTimeAsync(5000);
    await saver.flush();
    expect(write).not.toHaveBeenCalled();
  });

  describe('when a write fails', () => {
    /** A write that fails while `broken.on` is set, and a saver reporting its results. */
    function failingSaver() {
      vi.useFakeTimers();
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const broken = { on: true };
      const write = vi.fn(async (_s: GameState) => {
        if (broken.on) throw new Error('disk full');
      });
      const results: boolean[] = [];
      return { broken, write, results, saver: createDebouncedSaver(1000, write, (ok) => results.push(ok)) };
    }
    const withCoins = (coins: number): GameState => ({ ...createNewGame(T0, 'p1', 1), coins });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('reports it and tries the same state again until it is written', async () => {
      const { broken, write, results, saver } = failingSaver();
      saver.schedule(withCoins(1));
      await vi.advanceTimersByTimeAsync(1000);
      expect(results).toEqual([false]);
      await vi.advanceTimersByTimeAsync(SAVE_RETRY_MS);
      expect(results).toEqual([false, false]);
      broken.on = false;
      await vi.advanceTimersByTimeAsync(SAVE_RETRY_MS);
      expect(results).toEqual([false, false, true]);
      expect(write.mock.calls.map(([s]) => s.coins)).toEqual([1, 1, 1]);
      await vi.advanceTimersByTimeAsync(10 * SAVE_RETRY_MS);
      expect(write).toHaveBeenCalledTimes(3);
    });

    it('never writes the failed state over a newer one', async () => {
      const { broken, write, saver } = failingSaver();
      saver.schedule(withCoins(1));
      await vi.advanceTimersByTimeAsync(1000);
      broken.on = false;
      saver.schedule(withCoins(2));
      await vi.advanceTimersByTimeAsync(10 * SAVE_RETRY_MS);
      expect(write.mock.calls.map(([s]) => s.coins)).toEqual([1, 2]);
    });

    it('a failed flush rejects and is tried again too', async () => {
      const { broken, results, saver } = failingSaver();
      saver.schedule(withCoins(1));
      await expect(saver.flush()).rejects.toThrow('disk full');
      broken.on = false;
      await vi.advanceTimersByTimeAsync(SAVE_RETRY_MS);
      expect(results).toEqual([false, true]);
    });

    it('a write that fails after cancel is neither reported nor tried again', async () => {
      const { write, results, saver } = failingSaver();
      saver.schedule(withCoins(1));
      const flushed = saver.flush();
      saver.cancel();
      await expect(flushed).rejects.toThrow('disk full');
      await vi.advanceTimersByTimeAsync(10 * SAVE_RETRY_MS);
      expect(results).toEqual([]);
      expect(write).toHaveBeenCalledOnce();
    });
  });

  it('defaults to saveGame', async () => {
    const saver = createDebouncedSaver(1000);
    const s = { ...createNewGame(T0, 'p1', 1), coins: 9 };
    saver.schedule(s);
    await saver.flush();
    expect(await loadGame(NOW)).toEqual({ kind: 'loaded', state: s });
  });
});

import 'fake-indexeddb/auto';
import { clear, get, set } from 'idb-keyval';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createNewGame } from '../game';
import type { GameState } from '../game';
import { SAVE_KEY, acquireSingleTabLock, createDebouncedSaver, loadGame, saveGame } from './storage';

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
    expect(r.kind).toBe('new');
    expect(r.state.createdAt).toBe(NOW);
    expect(r.state.playerId).not.toBe('');
  });

  it('invalid JSON keeps the raw value under save-corrupt-<ts> and returns kind corrupt', async () => {
    await set(SAVE_KEY, '{not json');
    const r = await loadGame(NOW);
    expect(r.kind).toBe('corrupt');
    if (r.kind !== 'corrupt') return;
    expect(r.backupKey).toBe(`save-corrupt-${NOW}`);
    expect(await get(r.backupKey)).toBe('{not json');
    expect(await get(SAVE_KEY)).toBe('{not json');
    expect(r.state.createdAt).toBe(NOW);
  });

  it('schema-invalid save (e.g. coins: "x") returns kind corrupt and does not overwrite the backup', async () => {
    const bad = JSON.stringify({ ...createNewGame(T0, 'p1', 1), coins: 'x' });
    await set(SAVE_KEY, bad);
    const first = await loadGame(NOW);
    expect(first.kind).toBe('corrupt');
    expect(await get(`save-corrupt-${NOW}`)).toBe(bad);

    // The same raw value at the same timestamp reuses its backup.
    const again = await loadGame(NOW);
    expect(again).toMatchObject({ kind: 'corrupt', backupKey: `save-corrupt-${NOW}` });

    // A different raw value at the same timestamp must not replace the existing backup: it gets a suffixed key.
    await set(SAVE_KEY, 'other garbage');
    const second = await loadGame(NOW);
    expect(second).toMatchObject({ kind: 'corrupt', backupKey: `save-corrupt-${NOW}-1` });
    expect(await get(`save-corrupt-${NOW}`)).toBe(bad);
    expect(await get(`save-corrupt-${NOW}-1`)).toBe('other garbage');
    expect(await get(SAVE_KEY)).toBe('other garbage');
  });

  it('a save with an unknown speciesId returns kind corrupt and keeps the raw value as backup', async () => {
    const meters = { feed: { lastFilledAt: T0 }, water: { lastFilledAt: T0 }, groom: { lastFilledAt: T0 }, cuddle: { lastFilledAt: T0 } };
    const bad = JSON.stringify({
      ...createNewGame(T0, 'p1', 1),
      objects: [{ id: 1, kind: 'habitat', x: 7, y: 11, defId: 'meadow', animals: [{ id: 2, speciesId: 'unicorn', sex: 'f' }], meters }],
      nextId: 3,
    });
    await set(SAVE_KEY, bad);
    const r = await loadGame(NOW);
    expect(r.kind).toBe('corrupt');
    if (r.kind !== 'corrupt') return;
    expect(await get(r.backupKey)).toBe(bad);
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
    const onLocked1 = vi.fn();
    const onLocked2 = vi.fn();
    expect(await acquireSingleTabLock(onLocked1)).toBe(true);
    expect(await acquireSingleTabLock(onLocked2)).toBe(false);
    expect(onLocked1).not.toHaveBeenCalled();
    expect(onLocked2).toHaveBeenCalledOnce();
  });

  it('resolves true when navigator.locks is missing', async () => {
    vi.stubGlobal('navigator', {});
    const onLocked = vi.fn();
    expect(await acquireSingleTabLock(onLocked)).toBe(true);
    expect(onLocked).not.toHaveBeenCalled();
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

  it('defaults to saveGame', async () => {
    const saver = createDebouncedSaver(1000);
    const s = { ...createNewGame(T0, 'p1', 1), coins: 9 };
    saver.schedule(s);
    await saver.flush();
    expect(await loadGame(NOW)).toEqual({ kind: 'loaded', state: s });
  });
});

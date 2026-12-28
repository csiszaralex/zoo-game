import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDebouncedSaver } from '../save/storage';
import { createNewGame } from '../game';
import type { GameEvent, GameState, HabitatObj } from '../game';
import { testAnimal, testHabitat, testPath } from '../game/testAnimal';
import { SAVE_DEBOUNCE_MS, flushSave, initGameStore, onParkReplaced, useGameStore, useSaveStatus } from './gameStore';

const T0 = 1_000_000;
const HOUR = 3600_000;

function stubSaver() {
  return { schedule: vi.fn((_s: GameState) => {}), flush: vi.fn(async () => {}), cancel: vi.fn(() => {}) };
}

// A feeding station next to the entrance path, last collected at T0.
function zooWithShop(): GameState {
  return {
    ...createNewGame(T0, 'p1', 1),
    objects: [
      testPath(10, 7, 13),
      { id: 20, kind: 'shop', x: 8, y: 13, defId: 'feedingStation', lastCollectedAt: T0 },
    ],
    nextId: 100,
    firstSteps: null,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('gameStore', () => {
  it('a successful dispatch updates state, schedules a save and emits events with Date.now()', () => {
    const saver = stubSaver();
    initGameStore(zooWithShop(), saver);
    vi.spyOn(Date, 'now').mockReturnValue(T0 + HOUR);
    const events: GameEvent[] = [];
    const unsubscribe = useGameStore.getState().subscribeEvents((e) => events.push(e));

    const r = useGameStore.getState().dispatch({ type: 'collect', target: 20 });

    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(useGameStore.getState().state).toBe(r.state);
    expect(saver.schedule).toHaveBeenCalledTimes(2);
    expect(saver.schedule).toHaveBeenLastCalledWith(r.state);
    expect(r.events.length).toBeGreaterThan(0);
    expect(events).toEqual(r.events);

    unsubscribe();
    vi.spyOn(Date, 'now').mockReturnValue(T0 + 3 * HOUR);
    expect(useGameStore.getState().dispatch({ type: 'collect', target: 20 }).ok).toBe(true);
    expect(events).toEqual(r.events);
  });

  it('tells when another park takes the place of the running one, with that one there already', () => {
    initGameStore(zooWithShop(), stubSaver());
    const seen: number[] = [];
    const stop = onParkReplaced(() => seen.push(useGameStore.getState().state.coins));
    initGameStore({ ...zooWithShop(), coins: 777 }, stubSaver());
    stop();
    initGameStore(zooWithShop(), stubSaver());
    expect(seen).toEqual([777]);
  });

  it('a failed dispatch leaves state unchanged, saves nothing and emits nothing', () => {
    const saver = stubSaver();
    const initial = zooWithShop();
    initGameStore(initial, saver);
    saver.schedule.mockClear();
    vi.spyOn(Date, 'now').mockReturnValue(T0);
    const listener = vi.fn();
    useGameStore.getState().subscribeEvents(listener);

    const r = useGameStore.getState().dispatch({ type: 'collect', target: 20 });

    expect(r).toEqual({ ok: false, error: 'nothingToCollect' });
    expect(useGameStore.getState().state).toBe(initial);
    expect(saver.schedule).not.toHaveBeenCalled();
    expect(listener).not.toHaveBeenCalled();
  });

  it('initGameStore schedules the new state and re-init stops the old saver from writing a stale state', async () => {
    vi.useFakeTimers();
    const writesA: GameState[] = [];
    const writesB: GameState[] = [];
    const saverA = createDebouncedSaver(SAVE_DEBOUNCE_MS, async (s) => {
      writesA.push(s);
    });
    const saverB = createDebouncedSaver(SAVE_DEBOUNCE_MS, async (s) => {
      writesB.push(s);
    });
    const oldZoo = zooWithShop();
    initGameStore(oldZoo, saverA);
    vi.spyOn(Date, 'now').mockReturnValue(T0 + HOUR);
    const r = useGameStore.getState().dispatch({ type: 'collect', target: 20 });
    expect(r.ok).toBe(true);

    const imported = { ...createNewGame(T0, 'imported', 2), coins: 4242 };
    initGameStore(imported, saverB);
    await vi.advanceTimersByTimeAsync(10 * SAVE_DEBOUNCE_MS);

    expect(writesA).toEqual([]);
    expect(writesB).toEqual([imported]);
    expect(useGameStore.getState().state).toBe(imported);
  });

  it('the save status turns to failed when the browser refuses a write, and back when one succeeds', async () => {
    initGameStore(zooWithShop());
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('disk full', 'QuotaExceededError');
    });
    await expect(flushSave()).rejects.toThrow('disk full');
    expect(useSaveStatus.getState().failed).toBe(true);
    put.mockRestore();
    await flushSave();
    expect(useSaveStatus.getState().failed).toBe(false);
  });

  it('flushSave writes the state initGameStore scheduled without waiting for the debounce', async () => {
    vi.useFakeTimers();
    const writes: GameState[] = [];
    const saver = createDebouncedSaver(SAVE_DEBOUNCE_MS, async (s) => {
      writes.push(s);
    });
    const imported = { ...createNewGame(T0, 'imported', 2), coins: 77 };
    initGameStore(imported, saver);

    await flushSave();

    expect(writes).toEqual([imported]);
    await vi.advanceTimersByTimeAsync(10 * SAVE_DEBOUNCE_MS);
    expect(writes).toEqual([imported]);
  });
});

describe('gameStore time', () => {
  // A zebra pair whose spontaneous birth is due at T0 + 1; the cub will get id 100.
  function dueBirth(): GameState {
    return {
      ...createNewGame(T0, 'p1', 1),
      objects: [testHabitat(1, [testAnimal(1, 'zebra', 'm'), testAnimal(2, 'zebra', 'f')], { birthAt: T0 + 1 })],
      nextId: 100,
    };
  }
  const animalIds = () => (useGameStore.getState().state.objects[0] as HabitatObj).animals.map((a) => a.id);

  it('coming back after an hour keeps the time away and its events for the card, before the subscribers hear of them', () => {
    initGameStore({ ...dueBirth(), firstSteps: null }, stubSaver());
    const store = useGameStore.getState();
    let known = false;
    const unsubscribe = store.subscribeEvents((e) => {
      if (e.type === 'born') known = useGameStore.getState().away?.events.includes(e) ?? false;
    });
    vi.spyOn(Date, 'now').mockReturnValue(T0 + HOUR);
    store.tick();
    unsubscribe();
    expect(known).toBe(true);
    expect(useGameStore.getState().away?.ms).toBe(HOUR);
    expect(useGameStore.getState().away?.events[0]).toMatchObject({ type: 'born', animalId: 100 });

    // Away again with the card still open: it goes on.
    vi.spyOn(Date, 'now').mockReturnValue(T0 + 3 * HOUR);
    store.tick();
    expect(useGameStore.getState().away).toMatchObject({ ms: 3 * HOUR });
    expect(useGameStore.getState().away?.events[0]).toMatchObject({ animalId: 100 });

    store.closeAway();
    store.tick();
    expect(useGameStore.getState().away).toBeNull();
  });

  it('a shorter absence, the first steps and a save that does not know when it was played bring no card', () => {
    const awayAfter = (state: GameState, ms: number) => {
      initGameStore(state, stubSaver());
      vi.spyOn(Date, 'now').mockReturnValue(T0 + ms);
      useGameStore.getState().tick();
      return useGameStore.getState().away;
    };
    const running = { ...dueBirth(), firstSteps: null };
    expect(awayAfter(running, HOUR - 1)).toBeNull();
    expect(awayAfter(dueBirth(), 9 * HOUR)).toBeNull();
    expect(awayAfter({ ...running, playedAt: 0 }, 9 * HOUR)).toBeNull();
    expect(awayAfter(running, 9 * HOUR)).not.toBeNull();
  });

  it('dispatch lets due births happen before the command runs', () => {
    initGameStore(dueBirth(), stubSaver());
    vi.spyOn(Date, 'now').mockReturnValue(T0 + HOUR);
    const r = useGameStore.getState().dispatch({ type: 'renameAnimal', habitatId: 1, animalId: 100, name: 'Kicsi' });
    expect(r.ok).toBe(true);
    expect(animalIds()).toEqual([1, 2, 100]);
  });

  it('a refused command still keeps the time that passed, and saves it', () => {
    const saver = stubSaver();
    initGameStore(dueBirth(), saver);
    saver.schedule.mockClear();
    vi.spyOn(Date, 'now').mockReturnValue(T0 + HOUR);
    const r = useGameStore.getState().dispatch({ type: 'renameAnimal', habitatId: 1, animalId: 999, name: 'Kicsi' });
    expect(r.ok).toBe(false);
    expect(animalIds()).toEqual([1, 2, 100]);
    expect(saver.schedule).toHaveBeenCalledTimes(1);
  });

  it('tick reports a birth to subscribers and saves; a tick with nothing due saves nothing', () => {
    const saver = stubSaver();
    initGameStore(dueBirth(), saver);
    saver.schedule.mockClear();
    const events: GameEvent[] = [];
    const unsubscribe = useGameStore.getState().subscribeEvents((e) => events.push(e));
    vi.spyOn(Date, 'now').mockReturnValue(T0 + HOUR);
    useGameStore.getState().tick();
    expect(events[0]).toMatchObject({ type: 'born', animalId: 100 });
    expect(saver.schedule).toHaveBeenCalledTimes(1);
    useGameStore.getState().tick();
    expect(saver.schedule).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
});

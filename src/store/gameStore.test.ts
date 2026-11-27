import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDebouncedSaver } from '../save/storage';
import { createNewGame } from '../game';
import type { GameEvent, GameState } from '../game';
import { SAVE_DEBOUNCE_MS, flushSave, initGameStore, useGameStore } from './gameStore';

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
      { id: 10, kind: 'path', x: 7, y: 13 },
      { id: 20, kind: 'shop', x: 8, y: 13, defId: 'feedingStation', lastCollectedAt: T0 },
    ],
    nextId: 100,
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

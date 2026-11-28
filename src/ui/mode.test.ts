import { afterEach, describe, expect, it, vi } from 'vitest';
import { PATH_RESALE } from '../data';
import { createNewGame, type GameState } from '../game';
import { initGameStore, useGameStore } from '../store/gameStore';
import { runCommand } from './command';
import { NO_MODE, demolishCommand, placementOf, toggleDemolish, type Mode } from './mode';

const T0 = 1_000_000;

function stubSaver() {
  return { schedule: vi.fn((_s: GameState) => {}), flush: vi.fn(async () => {}), cancel: vi.fn(() => {}) };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('mode', () => {
  const placing: Mode = { kind: 'place', placement: { kind: 'path', size: 1 } };

  it('the demolish button enters demolish mode and leaves it when pressed again', () => {
    const on = toggleDemolish(NO_MODE);
    expect(on).toEqual({ kind: 'demolish' });
    expect(toggleDemolish(on)).toEqual(NO_MODE);
  });

  it('demolish mode replaces placement mode', () => {
    const on = toggleDemolish(placing);
    expect(on).toEqual({ kind: 'demolish' });
    expect(placementOf(on)).toBeNull();
    expect(placementOf(placing)).toEqual({ kind: 'path', size: 1 });
  });

  it('a click in demolish mode sells the object, the main building gives no command', () => {
    expect(demolishCommand(42)).toEqual({ type: 'sell', id: 42 });
    expect(demolishCommand('main')).toBeNull();
  });

  it('selling a path in demolish mode removes it and refunds PATH_RESALE', () => {
    const start: GameState = {
      ...createNewGame(T0, 'p1', 1),
      objects: [{ id: 10, kind: 'path', x: 7, y: 13 }],
      nextId: 11,
    };
    initGameStore(start, stubSaver());
    vi.spyOn(Date, 'now').mockReturnValue(T0);

    const cmd = demolishCommand(10);
    expect(cmd).not.toBeNull();
    if (!cmd) return;
    expect(runCommand(cmd)).toBe(true);

    const after = useGameStore.getState().state;
    expect(after.objects).toEqual([]);
    expect(after.coins).toBe(start.coins + PATH_RESALE);
  });
});

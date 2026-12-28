import { create } from 'zustand';
import { AWAY_CARD_MS } from '../data';
import { advanceTime, applyCommand, awayMs, createNewGame, markPlayed, trackGoals } from '../game';
import type { Command, CommandResult, GameEvent, GameState } from '../game';
import { createSaveWriter } from '../save/copies';
import { createStorageKeeper } from '../save/keepStorage';
import { createDebouncedSaver, type DebouncedSaver } from '../save/storage';

/** Successful commands within this window are written to IndexedDB once. */
export const SAVE_DEBOUNCE_MS = 1000;

/** What happened while the player was away: how long that was (ms), and the events of that time. */
export interface Away {
  ms: number;
  events: readonly GameEvent[];
}

interface GameStore {
  state: GameState;
  /** Set when the player comes back after AWAY_CARD_MS, until closeAway (AwayCard); null during the first steps. */
  away: Away | null;
  closeAway(): void;
  /** Lets the time up to now pass (advanceTime), runs the command, then lets newly possible events be scheduled. */
  dispatch(cmd: Command): CommandResult;
  /** Lets the time up to now pass; App calls it on start and every few seconds while the page is visible. */
  tick(): void;
  subscribeEvents(fn: (e: GameEvent) => void): () => void;
}

/** The app's only clock: the game logic receives time as a parameter, so e.g. the app calls loadGame(now()). */
export function now(): number {
  return Date.now();
}

let saver: DebouncedSaver | null = null;

const playedListeners = new Set<() => void>();

/** Hears every successful command: the player did something, not only time passed. */
export function onPlayed(fn: () => void): () => void {
  playedListeners.add(fn);
  return () => playedListeners.delete(fn);
}

const replacedListeners = new Set<() => void>();

/** Hears that another park took the place of the running one: whatever points into the old one (an id, a sale) means nothing any more. */
export function onParkReplaced(fn: () => void): () => void {
  replacedListeners.add(fn);
  return () => replacedListeners.delete(fn);
}

/** Whether the last write of the save failed; SaveFailedBar shows it. The saver keeps trying (createDebouncedSaver). */
export const useSaveStatus = create<{ failed: boolean }>()(() => ({ failed: false }));

const keepStorage = createStorageKeeper((globalThis.navigator as Navigator | undefined)?.storage);

function createStoreSaver(): DebouncedSaver {
  const write = createSaveWriter(now);
  return createDebouncedSaver(
    SAVE_DEBOUNCE_MS,
    async (state) => {
      await write(state);
      keepStorage(state);
    },
    (ok) => useSaveStatus.setState({ failed: !ok }),
  );
}

// Dev: a hot update of this module (or of the game modules it imports, which propagate to it) would
// recreate the store with the placeholder state, while boot()'s memo (src/boot.ts) keeps the finished
// boot promise, so initGameStore would never run again and dispatch would throw. Accepting the update
// and reloading the page boots afresh instead. Vite 8's hot.decline() is a no-op, so it cannot do this.
import.meta.hot?.accept(() => window.location.reload());

let detachFlushListeners: (() => void) | null = null;

export const useGameStore = create<GameStore>()((set, get) => {
  const listeners = new Set<(e: GameEvent) => void>();
  /** Sets and saves `next` when it differs from `before`, then tells the subscribers about `events`. */
  const commit = (before: GameState, next: GameState, events: readonly GameEvent[]) => {
    if (next !== before) {
      set({ state: next });
      saver?.schedule(next);
    }
    for (const e of events) for (const fn of listeners) fn(e);
  };
  /**
   * The time up to `t` passing. After a long absence its events also go to `away`, set before the subscribers hear of
   * them, so Toasts can leave them to the card. Coming back again with the card still open adds to it.
   */
  const pass = (before: GameState, t: number) => {
    const passed = advanceTime(before, t);
    const ms = awayMs(before, t);
    if (ms >= AWAY_CARD_MS && before.firstSteps === null) {
      const prev = get().away;
      set({ away: { ms: ms + (prev?.ms ?? 0), events: [...(prev?.events ?? []), ...passed.events] } });
    }
    return { ...passed, state: markPlayed(passed.state, t) };
  };
  return {
    away: null,
    closeAway: () => set({ away: null }),
    // Placeholder until initGameStore runs; dispatch refuses to work before that.
    state: createNewGame(0, '', 0),
    dispatch(cmd) {
      if (!saver) throw new Error('initGameStore must be called before dispatch');
      const t = now();
      const before = get().state;
      const passed = pass(before, t);
      const result = applyCommand(passed.state, cmd, t);
      const after = result.ok ? advanceTime(result.state, t) : { state: passed.state, events: [] };
      const happened = [...passed.events, ...(result.ok ? result.events : []), ...after.events];
      const goals = trackGoals(after.state, happened, t);
      const events = [...happened, ...goals.events];
      commit(before, goals.state, events);
      if (result.ok) for (const fn of playedListeners) fn();
      return result.ok ? { ok: true, state: goals.state, events } : result;
    },
    tick() {
      if (!saver) return;
      const before = get().state;
      const t = now();
      const passed = pass(before, t);
      const goals = trackGoals(passed.state, passed.events, t);
      commit(before, goals.state, [...passed.events, ...goals.events]);
    },
    subscribeEvents(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
  };
});

/** Whether a loaded or new game is in the store, not the placeholder. */
export const isGameRunning = (): boolean => saver !== null;

/** Writes the pending state now instead of after the debounce, e.g. right after an import. */
export function flushSave(): Promise<void> {
  if (!saver) throw new Error('initGameStore must be called before flushSave');
  return saver.flush();
}

/**
 * Seeds the store with a state (loaded or imported) and schedules saving it. Call only after
 * acquireSingleTabLock resolved true. On re-init the previous saver's pending state is dropped, so a
 * stale state can never overwrite the new one, and onParkReplaced's listeners hear of it.
 *
 * Saving on close: visibilitychange to hidden is the primary flush trigger (it fires reliably, also on
 * mobile); pagehide is best effort, since the browser may not finish an IndexedDB write while unloading.
 * On a hard close at most the last SAVE_DEBOUNCE_MS of actions are lost.
 */
export function initGameStore(state: GameState, s: DebouncedSaver = createStoreSaver()): void {
  const replaces = saver !== null;
  if (saver !== s) saver?.cancel();
  saver = s;
  useGameStore.setState({ state, away: null });
  s.schedule(state);
  if (replaces) for (const fn of replacedListeners) fn();
  detachFlushListeners?.();
  detachFlushListeners = null;
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const flush = () => {
    s.flush().catch((err: unknown) => console.error('Saving the game failed', err));
  };
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') flush();
  };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', flush);
  detachFlushListeners = () => {
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', flush);
  };
}

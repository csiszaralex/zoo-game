import { entries, get, set, update } from 'idb-keyval';
import { createNewGame } from '../game';
import type { GameState } from '../game';
import { migrate } from './migrate';

export const SAVE_KEY = 'zoo-save';
const LOCK_NAME = 'zoo-game';

/** A failed write is tried again after this long (createDebouncedSaver). */
export const SAVE_RETRY_MS = 5000;

export type LoadResult =
  | { kind: 'loaded'; state: GameState }
  | { kind: 'new'; state: GameState }
  /** The stored save cannot be read; `raw` is what is stored, as text. */
  | { kind: 'corrupt'; raw: string };

/** An unreadable save set aside by startOver. */
export interface SetAsideSave {
  key: string;
  /** When it was set aside. */
  at: number;
  raw: string;
  /** The game in it when this version can read it, else null. */
  state: GameState | null;
}

const SET_ASIDE_KEY = /^save-corrupt-(\d+)(?:-\d+)?$/;

/** A stored value as text: a save is stored as a JSON string, anything else is written out as JSON. */
const textOf = (raw: unknown): string => (typeof raw === 'string' ? raw : (JSON.stringify(raw) ?? String(raw)));

/** Reads a stored value, or null when it is no valid save. */
function readSave(raw: unknown): GameState | null {
  try {
    if (typeof raw !== 'string') return null;
    return migrate(JSON.parse(raw));
  } catch (err) {
    console.warn('The save cannot be read', err);
    return null;
  }
}

/** 128 random bits as hex. Not crypto.randomUUID, which a page without https lacks. */
const newPlayerId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

/** The only place a fresh playerId and seed are generated. */
function newGame(now: number): GameState {
  const [seed = 0] = crypto.getRandomValues(new Uint32Array(1));
  return createNewGame(now, newPlayerId(), seed);
}

/** The stored save as text, readable or not, or null when there is none. */
export async function storedSave(): Promise<string | null> {
  const raw = await get<unknown>(SAVE_KEY);
  return raw === undefined ? null : textOf(raw);
}

/** Loads the save stored under SAVE_KEY. Writes nothing: an unreadable save stays where it is (startOver). */
export async function loadGame(now: number): Promise<LoadResult> {
  const raw = await get<unknown>(SAVE_KEY);
  if (raw === undefined) return { kind: 'new', state: newGame(now) };
  const state = readSave(raw);
  return state ? { kind: 'loaded', state } : { kind: 'corrupt', raw: textOf(raw) };
}

/**
 * Gives a new game in place of an unreadable save, after copying that save verbatim to `save-corrupt-<now>`. Rejects,
 * without a new game, when the copy fails. SAVE_KEY itself is replaced only by the next saveGame.
 */
export async function startOver(now: number): Promise<GameState> {
  const raw = await get<unknown>(SAVE_KEY);
  if (raw !== undefined) await setAside(raw, now);
  return newGame(now);
}

/** The saves set aside by startOver, the newest first. */
export async function listSetAside(): Promise<SetAsideSave[]> {
  const found: SetAsideSave[] = [];
  for (const [key, raw] of await entries<IDBValidKey, unknown>()) {
    if (typeof key !== 'string') continue;
    const at = SET_ASIDE_KEY.exec(key)?.[1];
    if (at !== undefined) found.push({ key, at: Number(at), raw: textOf(raw), state: readSave(raw) });
  }
  return found.sort((a, b) => b.at - a.at);
}

/** Writes raw to the first `save-corrupt-<now>[-n]` key that is free or already holds the same value. */
async function setAside(raw: unknown, now: number): Promise<void> {
  for (let n = 0; ; n++) {
    const key = n === 0 ? `save-corrupt-${now}` : `save-corrupt-${now}-${n}`;
    let stored = false;
    // update() reads and writes in one transaction, so the check-and-set cannot race.
    await update(key, (existing: unknown) => {
      stored = existing === undefined || existing === raw;
      return stored ? raw : existing;
    });
    if (stored) return;
  }
}

/** Stores the state as a JSON string, so an unreadable one can be handed back and set aside verbatim. */
export async function saveGame(state: GameState): Promise<void> {
  await set(SAVE_KEY, JSON.stringify(state));
}

export interface DebouncedSaver {
  schedule(s: GameState): void;
  /** Writes the pending state now (no-op if none) and resolves when every started write has finished. */
  flush(): Promise<void>;
  /** Drops the pending state without writing it. A write that already started still finishes. */
  cancel(): void;
}

/**
 * Trailing debounce over `write`; writes are chained so they never overlap or reorder. A failed write is tried again
 * every SAVE_RETRY_MS, unless a newer state was scheduled since (that one is written instead) or the saver was
 * cancelled. `onResult` hears whether each write succeeded, until cancel.
 */
export function createDebouncedSaver(
  delayMs: number,
  write: (state: GameState) => Promise<void> = saveGame,
  onResult: (ok: boolean) => void = () => {},
): DebouncedSaver {
  let pending: GameState | null = null;
  // The last scheduled state, kept while it is written; null once cancelled.
  let newest: GameState | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let chain: Promise<void> = Promise.resolve();

  const writePending = (): Promise<void> => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    const state = pending;
    pending = null;
    if (state !== null) chain = chain.catch(() => {}).then(() => attempt(state));
    return chain;
  };

  const startTimer = (ms: number) => {
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => {
      writePending().catch((err: unknown) => console.error('Saving the game failed', err));
    }, ms);
  };

  const attempt = async (state: GameState): Promise<void> => {
    try {
      await write(state);
    } catch (err) {
      if (newest === state) {
        pending = state;
        startTimer(SAVE_RETRY_MS);
      }
      if (newest !== null) onResult(false);
      throw err;
    }
    if (newest !== null) onResult(true);
  };

  return {
    schedule(s) {
      pending = s;
      newest = s;
      startTimer(delayMs);
    },
    flush: writePending,
    cancel() {
      if (timer !== null) clearTimeout(timer);
      timer = null;
      pending = null;
      newest = null;
    },
  };
}

/**
 * Takes the 'zoo-game' Web Lock so only one tab runs the game. Resolves true and holds the lock for the
 * page lifetime, or resolves false when another tab holds it. Without navigator.locks the lock cannot be
 * enforced, so it resolves true.
 */
export function acquireSingleTabLock(): Promise<boolean> {
  const locks = (globalThis.navigator as Navigator | undefined)?.locks;
  if (!locks) return Promise.resolve(true);
  return new Promise<boolean>((resolve, reject) => {
    locks
      .request(LOCK_NAME, { ifAvailable: true }, (lock) => {
        if (lock === null) {
          resolve(false);
          return;
        }
        resolve(true);
        // Never settles, so the lock is released only when the page goes away.
        return new Promise<never>(() => {});
      })
      .catch(reject);
  });
}

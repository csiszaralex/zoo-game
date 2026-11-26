import { get, set, update } from 'idb-keyval';
import { createNewGame } from '../game';
import type { GameState } from '../game';
import { migrate } from './migrate';

export const SAVE_KEY = 'zoo-save';
const LOCK_NAME = 'zoo-game';

export type LoadResult =
  | { kind: 'loaded'; state: GameState }
  | { kind: 'new'; state: GameState }
  | { kind: 'corrupt'; state: GameState; backupKey: string };

/** The only place a fresh playerId and seed are generated. */
function newGame(now: number): GameState {
  const [seed = 0] = crypto.getRandomValues(new Uint32Array(1));
  return createNewGame(now, crypto.randomUUID(), seed);
}

/**
 * Loads the save stored under SAVE_KEY. An unreadable save is copied verbatim to `save-corrupt-<now>`
 * and a new game is returned. If that key already holds a different value, the backup goes to
 * `save-corrupt-<now>-1`, `-2`, … instead; existing backups are never replaced. SAVE_KEY itself is
 * left untouched; it is replaced only by the next saveGame.
 */
export async function loadGame(now: number): Promise<LoadResult> {
  const raw = await get<unknown>(SAVE_KEY);
  if (raw === undefined) return { kind: 'new', state: newGame(now) };
  try {
    if (typeof raw !== 'string') throw new Error('save is not a JSON string');
    return { kind: 'loaded', state: migrate(JSON.parse(raw)) };
  } catch {
    return { kind: 'corrupt', state: newGame(now), backupKey: await backUpCorrupt(raw, now) };
  }
}

/** Writes raw to the first `save-corrupt-<now>[-n]` key that is free or already holds the same value. */
async function backUpCorrupt(raw: unknown, now: number): Promise<string> {
  for (let n = 0; ; n++) {
    const key = n === 0 ? `save-corrupt-${now}` : `save-corrupt-${now}-${n}`;
    let stored = false;
    // update() reads and writes in one transaction, so the check-and-set cannot race.
    await update(key, (existing: unknown) => {
      stored = existing === undefined || existing === raw;
      return stored ? raw : existing;
    });
    if (stored) return key;
  }
}

/** Stores the state as a JSON string, so a corrupt value can later be backed up verbatim. */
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

/** Trailing debounce over `write`; writes are chained so they never overlap or reorder. */
export function createDebouncedSaver(
  delayMs: number,
  write: (state: GameState) => Promise<void> = saveGame,
): DebouncedSaver {
  let pending: GameState | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let chain: Promise<void> = Promise.resolve();

  const writePending = (): Promise<void> => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    const state = pending;
    pending = null;
    if (state !== null) chain = chain.catch(() => {}).then(() => write(state));
    return chain;
  };

  return {
    schedule(s) {
      pending = s;
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(() => {
        writePending().catch((err: unknown) => console.error('Saving the game failed', err));
      }, delayMs);
    },
    flush: writePending,
    cancel() {
      if (timer !== null) clearTimeout(timer);
      timer = null;
      pending = null;
    },
  };
}

/**
 * Takes the 'zoo-game' Web Lock so only one tab runs the game. Resolves true and holds the lock for the
 * page lifetime, or calls onLocked and resolves false when another tab holds it. Without navigator.locks
 * the lock cannot be enforced, so it resolves true.
 */
export function acquireSingleTabLock(onLocked: () => void): Promise<boolean> {
  const locks = (globalThis.navigator as Navigator | undefined)?.locks;
  if (!locks) return Promise.resolve(true);
  return new Promise<boolean>((resolve, reject) => {
    locks
      .request(LOCK_NAME, { ifAvailable: true }, (lock) => {
        if (lock === null) {
          onLocked();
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

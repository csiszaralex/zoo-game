import { acquireSingleTabLock, loadGame, startOver } from './save/storage';
import { initGameStore, now } from './store/gameStore';
import { parkToStart, sync } from './sync';

export type BootResult =
  | { kind: 'locked' }
  /** The save cannot be read, and no game runs until the player decides (RecoveryScreen); `raw` is its text. */
  | { kind: 'corrupt'; raw: string }
  /** The save comes from a newer version of the game (NewerSaveScreen): this page is an old one. */
  | { kind: 'newer'; raw: string }
  | { kind: 'ready' };

/**
 * Takes the single-tab lock, loads the save and seeds the store. Leaves the store alone if the lock is taken or the
 * save is unreadable, so nothing is saved over it. A signed-in player's newer park on the server comes first (parkToStart).
 */
export async function startGame(): Promise<BootResult> {
  const gotLock = await acquireSingleTabLock();
  if (!gotLock) return { kind: 'locked' };
  const result = await loadGame(now());
  if (result.kind === 'corrupt' || result.kind === 'newer') return result;
  initGameStore((await parkToStart(result.state, result.kind === 'new')) ?? result.state);
  return { kind: 'ready' };
}

interface BootMemo {
  promise?: Promise<BootResult>;
}

/**
 * Kept in import.meta.hot.data in dev, so the memo survives a hot update of this module too (Vite hands
 * the same data object to the new module instance). Without HMR (build, tests) a plain module-level object.
 */
const memo: BootMemo = (import.meta.hot?.data as BootMemo | undefined) ?? {};

/**
 * startGame exactly once per page. StrictMode runs effects twice in dev and a hot update re-runs App's
 * effects: a second lock request from the same tab would find this tab's own lock and report it as locked.
 */
export function boot(): Promise<BootResult> {
  memo.promise ??= startGame();
  return memo.promise;
}

/** The player's choice on the RecoveryScreen: sets the unreadable save aside and starts a new game (startOver). */
export async function bootNewGame(): Promise<BootResult> {
  const state = await startOver(now());
  // The server's park is still good; the new game must not count as its next step.
  await sync.forget();
  initGameStore(state);
  // Later boot() calls find the running game.
  memo.promise = Promise.resolve({ kind: 'ready' });
  return memo.promise;
}

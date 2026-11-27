import { acquireSingleTabLock, loadGame } from './save/storage';
import { initGameStore, now } from './store/gameStore';

export type BootResult =
  | { kind: 'locked' }
  /** corruptBackupKey: where an unreadable save was backed up (a new game was started instead), else null. */
  | { kind: 'ready'; corruptBackupKey: string | null };

/** Takes the single-tab lock, loads the save and seeds the store. Leaves the store alone if the lock is taken. */
export async function startGame(): Promise<BootResult> {
  // App shows the locked screen from the result, so the callback has nothing to do.
  const gotLock = await acquireSingleTabLock(() => {});
  if (!gotLock) return { kind: 'locked' };
  const result = await loadGame(now());
  initGameStore(result.state);
  return { kind: 'ready', corruptBackupKey: result.kind === 'corrupt' ? result.backupKey : null };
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

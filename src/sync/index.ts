import { get, set } from 'idb-keyval';
import type { GameState } from '../game';
import { copyBefore, createSaveWriter } from '../save/copies';
import { flushSave, initGameStore, now, onPlayed, useGameStore } from '../store/gameStore';
import type { SyncRecord } from './record';
import { UPLOAD_MS, createSync, type SyncNews } from './sync';

/** How often a long park is packed ahead while the player plays (createSync's prepare). */
const PREPARE_MS = 5000;

/** Where the browser keeps its SyncRecord, beside the save. */
const RECORD_KEY = 'zoo-sync';

const listeners = new Set<(what: SyncNews) => void>();

/** The sync of this page (createSync). */
export const sync = createSync({
  fetch: (input, init) => fetch(input, init),
  now,
  game: () => useGameStore.getState().state,
  replace: async (state) => {
    initGameStore(state);
    await flushSave();
  },
  copy: (save) => copyBefore('beforeSync', save, now()),
  loadRecord: async () => (await get<SyncRecord>(RECORD_KEY)) ?? null,
  saveRecord: (record) => set(RECORD_KEY, record),
  tell: (what) => {
    for (const fn of listeners) fn(what);
  },
});

/** Hears what the sync did by itself. */
export function onSync(fn: (what: SyncNews) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** How the sign-in at Google went, from the address the server sent the player back to (server/app.ts). */
export type LoginResult = 'done' | 'failed' | 'cancelled';

export function loginResult(search: string = globalThis.location?.search ?? ''): LoginResult | null {
  const result = new URLSearchParams(search).get('login');
  return result === 'done' || result === 'failed' || result === 'cancelled' ? result : null;
}

/** Takes the result of the sign-in out of the address, so a reload does not tell it again. */
export function clearLoginResult(): void {
  const url = new URL(window.location.href);
  url.searchParams.delete('login');
  window.history.replaceState(null, '', url);
}

/** Leaves for Google's page with the game saved. */
export async function signIn(): Promise<void> {
  await flushSave().catch((err: unknown) => console.error('Saving before the sign-in failed', err));
  window.location.assign('/api/auth/login');
}

/** At the start, before the game runs: the server's newer park, stored already, or null (createSync's start). */
export const parkToStart = (here: GameState, isNew: boolean): Promise<GameState | null> => sync.start(here, isNew, loginResult() === 'done', createSaveWriter(now));

/** Syncs while the game runs: every UPLOAD_MS, and when the player leaves the page or comes back to it, and when the connection is back. */
export function startSync(): () => void {
  void sync.check();
  const timer = setInterval(() => {
    if (!document.hidden) void sync.tick();
  }, UPLOAD_MS);
  const preparer = setInterval(() => {
    sync.prepare().catch((err: unknown) => console.warn('Packing the park ahead failed', err));
  }, PREPARE_MS);
  const onVisibility = () => void (document.hidden ? sync.push(true) : sync.back());
  const onBack = () => void sync.back();
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('focus', onBack);
  // A laptop that wakes up looks before its network is there.
  window.addEventListener('online', onBack);
  const stop = onPlayed(sync.touch);
  return () => {
    clearInterval(timer);
    clearInterval(preparer);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('focus', onBack);
    window.removeEventListener('online', onBack);
    stop();
  };
}

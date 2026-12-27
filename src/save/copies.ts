import { delMany, entries, get, keys, set } from 'idb-keyval';
import type { GameState } from '../game';
import { localDay } from './localDay';
import { SAVE_KEY, SET_ASIDE_PREFIX, readSave, saveGame, textOf } from './storage';

/** How many copies are kept of a kind; a save set aside stays for good. A few of the games before a new one, so that starting over twice does not lose the real zoo. */
const KEPT = { daily: 3, beforeImport: 1, beforeNew: 3 } as const;

/** setAside: an unreadable save (startOver); daily: createSaveWriter; beforeImport, beforeNew: copyBefore. */
export type CopyKind = 'setAside' | 'daily' | 'beforeImport' | 'beforeNew';

/** An earlier save kept beside the current one. */
export interface SaveCopy {
  key: string;
  kind: CopyKind;
  /** When the copy was made. */
  at: number;
  raw: string;
  /** The game in it when this version can read it, else null. */
  state: GameState | null;
}

/** A copy's key is its kind's prefix, the time it was made, and for a set aside save maybe `-1`, `-2`, … */
const PREFIX: Record<CopyKind, string> = {
  setAside: SET_ASIDE_PREFIX,
  daily: 'save-daily-',
  beforeImport: 'save-before-import-',
  beforeNew: 'save-before-new-',
};
const KINDS = Object.keys(PREFIX) as CopyKind[];

/** What a storage key says about the copy under it, or null when it holds none. */
function parseKey(key: IDBValidKey): { key: string; kind: CopyKind; at: number } | null {
  if (typeof key !== 'string') return null;
  const kind = KINDS.find((k) => key.startsWith(PREFIX[k]));
  const at = kind && /^(\d+)(?:-\d+)?$/.exec(key.slice(PREFIX[kind].length))?.[1];
  return kind && at ? { key, kind, at: Number(at) } : null;
}

/** Every copy, the newest first. */
export async function listCopies(): Promise<SaveCopy[]> {
  const found: SaveCopy[] = [];
  for (const [key, raw] of await entries<IDBValidKey, unknown>()) {
    const copy = parseKey(key);
    if (copy) found.push({ ...copy, raw: textOf(raw), state: readSave(raw) });
  }
  return found.sort((a, b) => b.at - a.at);
}

const keysOf = async (kind: CopyKind) => (await keys()).map(parseKey).filter((c) => c !== null && c.kind === kind) as { key: string; at: number }[];

/** Copies the stored save as today's daily copy, unless today has one or the save is unreadable, and drops the oldest. */
async function copyDaily(now: number): Promise<void> {
  const copies = await keysOf('daily');
  if (copies.some((c) => localDay(c.at) === localDay(now))) return;
  const raw = await get<unknown>(SAVE_KEY);
  if (raw === undefined || readSave(raw) === null) return;
  const key = `${PREFIX.daily}${now}`;
  await set(key, raw);
  await dropOldest('daily', [...copies, { key, at: now }], now);
}

/** Drops the oldest `copies` of a kind beyond KEPT. */
async function dropOldest(kind: keyof typeof KEPT, copies: readonly { key: string; at: number }[], now: number): Promise<void> {
  // A copy dated in the future (the clock was set ahead once) counts as the oldest, or it would outlive every new one.
  const age = (c: { at: number }) => (c.at > now ? Infinity : now - c.at);
  const newestFirst = [...copies].sort((a, b) => age(a) - age(b));
  await delMany(newestFirst.slice(KEPT[kind]).map((c) => c.key));
}

/**
 * A `write` for createDebouncedSaver: the first write of each day keeps the save it replaces as a daily copy, so the
 * copy holds the zoo as the last played day left it. A failed copy does not stop the save; the next write tries again.
 */
export function createSaveWriter(now: () => number): (state: GameState) => Promise<void> {
  let copiedDay: string | null = null;
  return async (state) => {
    const at = now();
    if (localDay(at) !== copiedDay) {
      try {
        await copyDaily(at);
        copiedDay = localDay(at);
      } catch (err) {
        console.error('Making the daily copy failed', err);
      }
    }
    await saveGame(state);
  };
}

/** Keeps the game an import or a new game is about to replace. Rejects when it cannot be stored. */
export async function copyBefore(kind: 'beforeImport' | 'beforeNew', state: GameState, now: number): Promise<void> {
  await set(`${PREFIX[kind]}${now}`, JSON.stringify(state));
  await dropOldest(kind, await keysOf(kind), now);
}

import { delMany, entries, get, keys, set } from 'idb-keyval';
import { SAVE_VERSION, type GameState } from '../game';
import { localDay } from './localDay';
import { SAVE_KEY, SET_ASIDE_PREFIX, readSave, saveGame, textOf } from './storage';

/** How many copies are kept of a kind; a save set aside stays for good. A few of the games before a new one, so that starting over twice does not lose the real zoo. */
const KEPT = { daily: 3, beforeUpdate: 2, beforeImport: 1, beforeNew: 3, beforeSync: 3 } as const;

/** setAside: an unreadable save (startOver); daily and beforeUpdate: createSaveWriter; beforeImport, beforeNew, beforeSync: copyBefore. */
export type CopyKind = 'setAside' | 'daily' | 'beforeUpdate' | 'beforeImport' | 'beforeNew' | 'beforeSync';

/** An earlier save kept beside the current one. */
export interface SaveCopy {
  key: string;
  kind: CopyKind;
  /** When the copy was made. */
  at: number;
  raw: string;
  /** The game in it, or why this version cannot read it (readSave). */
  state: ReturnType<typeof readSave>;
}

/** A copy's key is its kind's prefix, the time it was made, and for a set aside save maybe `-1`, `-2`, … */
const PREFIX: Record<CopyKind, string> = {
  setAside: SET_ASIDE_PREFIX,
  daily: 'save-daily-',
  beforeUpdate: 'save-before-update-',
  beforeImport: 'save-before-import-',
  beforeNew: 'save-before-new-',
  beforeSync: 'save-before-sync-',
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
  if (raw === undefined || typeof readSave(raw) === 'string') return;
  const key = `${PREFIX.daily}${now}`;
  await set(key, raw);
  await dropOldest('daily', [...copies, { key, at: now }], now);
}

/** Whether a stored value is a save of an older version, which the next write turns into the current one. */
function isOlder(raw: unknown): boolean {
  if (typeof readSave(raw) === 'string') return false;
  return (JSON.parse(raw as string) as { version: number }).version < SAVE_VERSION;
}

/** Keeps the stored save as it is when it is of an older version, before the first write over it. */
async function copyBeforeUpdate(now: number): Promise<void> {
  const raw = await get<unknown>(SAVE_KEY);
  if (raw === undefined || !isOlder(raw)) return;
  await set(`${PREFIX.beforeUpdate}${now}`, raw);
  await dropOldest('beforeUpdate', await keysOf('beforeUpdate'), now);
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
 * copy holds the zoo as the last played day left it. The very first write keeps a save of an older version too. A failed
 * copy does not stop the save; the next write tries the daily one again.
 */
export function createSaveWriter(now: () => number): (state: GameState) => Promise<void> {
  let copiedDay: string | null = null;
  let updated = false;
  return async (state) => {
    const at = now();
    if (!updated) {
      updated = true;
      await copyBeforeUpdate(at).catch((err: unknown) => console.error('Copying the save before its update failed', err));
    }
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

/** Keeps the game an import or a new game is about to replace, or the park not chosen on two devices (as its text). Rejects when it cannot be stored. */
export async function copyBefore(kind: 'beforeImport' | 'beforeNew' | 'beforeSync', state: GameState | string, now: number): Promise<void> {
  await set(`${PREFIX[kind]}${now}`, typeof state === 'string' ? state : JSON.stringify(state));
  await dropOldest(kind, await keysOf(kind), now);
}

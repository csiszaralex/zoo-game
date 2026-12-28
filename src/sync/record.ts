import type { ParkInfo } from '../../server/parks';
import type { GameState } from '../game';

/** What this browser knows of how its park stands to the one on the server. */
export interface SyncRecord {
  account: string;
  /** The server's rev that the park here builds on; 0 when it was never uploaded. */
  rev: number;
  /** Whether the player did anything since the last upload started. Time passing alone does not count: it passes the same way everywhere. */
  touched: boolean;
  /** The marks of the uploads whose answer never came, the last one at the end. */
  attempts: string[];
  /**
   * When the player first did something for each of the attempts, and last for what no upload has yet (while `touched`), so one
   * entry for each. Missing or of another length when that is not known (playedSince).
   */
  starts?: number[];
  /** Whether the player knows that this browser is signed out. */
  left?: boolean;
}

/** How many attempts are remembered; one whose answer is lost is told from the last one that arrived, so the old ones hardly matter. */
const ATTEMPTS = 100;

const unsynced = (r: SyncRecord): boolean => r.touched || r.attempts.length > 0;

/** The player did something at `now`. */
export const touchedAt = (r: SyncRecord, now: number): SyncRecord => (r.touched ? r : { ...r, touched: true, starts: [...(r.starts ?? []), now] });

/** An upload starts under `mark`; `touched` tells whether it leaves something out that the player did. */
export function sending(r: SyncRecord, mark: string, touched: boolean): SyncRecord {
  const attempts = [...r.attempts, mark].slice(-ATTEMPTS);
  const known = r.starts?.length === r.attempts.length + Number(r.touched) ? r.starts : [];
  const [first, last] = [known[0], known.at(-1)];
  if (first === undefined || last === undefined) return { ...r, touched, attempts, starts: undefined };
  // An upload of what an earlier one had sent already began with that.
  const starts = r.touched && !touched ? known : [...known, last];
  const over = starts.length - attempts.length - Number(touched);
  // The beginning stays however many attempts are forgotten.
  return { ...r, touched, attempts, starts: over > 0 ? [first, ...starts.slice(over + 1)] : starts };
}

/** The upload `mark` arrived: what is left is what the player did after it. */
export function arrived(r: SyncRecord, mark: string, rev: number): SyncRecord {
  const at = r.attempts.lastIndexOf(mark);
  return { ...r, rev, touched: r.touched || at !== r.attempts.length - 1, attempts: [], ...(r.starts && { starts: r.starts.slice(at + 1, at + 2) }) };
}

/** When the player first did something here that the server does not have, or null when that is nothing or not known. */
export const playedSince = (r: SyncRecord): number | null => (r.starts?.length === r.attempts.length + Number(r.touched) ? (r.starts[0] ?? null) : null);

/**
 * Finds this browser's own uploads when their answers got lost, e.g. as the page closed: `accepted` is the last one that
 * arrived. When another device has uploaded since, the rev stays behind the server's and stepOf goes on from there.
 */
export function confirmed(record: SyncRecord, park: ParkInfo | null, accepted: string | null): SyncRecord {
  const mark = park && [park.mark, accepted].find((m) => m !== null && record.attempts.includes(m));
  if (!park || !mark) return record;
  return arrived(record, mark, mark === park.mark ? park.rev : record.rev);
}

/** A game nobody has done anything in yet; nothing is lost with it. */
export const isUntouched = (state: GameState): boolean => state.level === 1 && state.xp === 0 && state.objects.length === 0;

/** What to do with the two parks: nothing, upload the one here, take the server's, or ask the player because both were played. */
export function stepOf(record: SyncRecord | null, park: ParkInfo | null, untouched: boolean): 'same' | 'upload' | 'take' | 'ask' {
  if (!park) return record ? (unsynced(record) || record.rev > 0 ? 'upload' : 'same') : untouched ? 'same' : 'upload';
  if (!record) return untouched ? 'take' : 'ask';
  if (park.rev === record.rev) return unsynced(record) ? 'upload' : 'same';
  return unsynced(record) ? 'ask' : 'take';
}

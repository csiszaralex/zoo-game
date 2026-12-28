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
  /** Whether the player knows that this browser is signed out. */
  left?: boolean;
}

const unsynced = (r: SyncRecord): boolean => r.touched || r.attempts.length > 0;

/**
 * Finds this browser's own uploads when their answers got lost, e.g. as the page closed: `accepted` is the last one that
 * arrived. When another device has uploaded since, the rev stays behind the server's and stepOf goes on from there.
 */
export function confirmed(record: SyncRecord, park: ParkInfo | null, accepted: string | null): SyncRecord {
  const arrived = park && [park.mark, accepted].find((mark) => mark !== null && record.attempts.includes(mark));
  if (!park || !arrived) return record;
  return { ...record, rev: arrived === park.mark ? park.rev : record.rev, touched: record.touched || record.attempts.at(-1) !== arrived, attempts: [] };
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

import type { Database } from './env';

/** The longest `data` that is taken, in characters. A park that fills the whole plot packs into about 6000. */
export const MAX_PARK_LENGTH = 500_000;

/** What is known of an account's park without opening it. */
export interface ParkInfo {
  rev: number;
  mark: string;
  version: number;
  level: number;
  coins: number;
  playedAt: number;
}

/** An upload: `base` is the rev the device's park builds on, 0 when it knows of none; `account` is the one the device believes to be signed in to. */
export type Upload = Omit<ParkInfo, 'rev'> & { account: string; base: number; data: string };

const INFO = 'rev, mark, version, level, coins, played_at AS playedAt';

export const parkInfo = (db: Database, account: string): Promise<ParkInfo | null> => db.prepare(`SELECT ${INFO} FROM parks WHERE account_id = ?`).bind(account).first<ParkInfo>();

export const parkOf = (db: Database, account: string): Promise<(ParkInfo & { data: string }) | null> =>
  db.prepare(`SELECT ${INFO}, data FROM parks WHERE account_id = ?`).bind(account).first<ParkInfo & { data: string }>();

/** Reads an upload's body, or null when it is not one. */
export function readUpload(body: unknown): Upload | null {
  const u = (typeof body === 'object' && body !== null ? body : {}) as Record<keyof Upload, unknown>;
  const whole = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;
  const { account, base, mark, version, level, coins, playedAt, data } = u;
  if (!whole(base) || !whole(version) || !whole(level) || !whole(playedAt)) return null;
  if (typeof account !== 'string' || typeof coins !== 'number' || !Number.isFinite(coins) || typeof mark !== 'string' || !/^[\w-]{8,64}$/.test(mark) || typeof data !== 'string' || data === '') return null;
  return { account, base, mark, version, level, coins, playedAt, data };
}

/** Puts the park in place of the one it builds on. Gives its rev, or null when another device was faster. */
export async function savePark(db: Database, u: Upload): Promise<number | null> {
  const values = [u.mark, u.version, u.level, u.coins, u.playedAt, u.data] as const;
  const statement =
    u.base === 0
      ? db
          .prepare('INSERT INTO parks (mark, version, level, coins, played_at, data, account_id, rev) VALUES (?, ?, ?, ?, ?, ?, ?, 1) ON CONFLICT (account_id) DO NOTHING RETURNING rev')
          .bind(...values, u.account)
      : db
          .prepare('UPDATE parks SET mark = ?, version = ?, level = ?, coins = ?, played_at = ?, data = ?, rev = rev + 1 WHERE account_id = ? AND rev = ? RETURNING rev')
          .bind(...values, u.account, u.base);
  return (await statement.first<{ rev: number }>())?.rev ?? null;
}

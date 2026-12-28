import type { Database } from './env';
import { randomToken, sha256 } from './tokens';

const DAY_MS = 86_400_000;
/** A browser stays signed in this long after it was last used. */
export const SESSION_MS = 180 * DAY_MS;

export interface Account {
  id: string;
  createdAt: number;
  /** The mark of the last upload taken from this browser (server/parks.ts). */
  accepted: string | null;
  /** Whether the session was made to last SESSION_MS from now, so the cookie has to be as well. */
  renewed: boolean;
}

const dayOf = (at: number): number => Math.floor(at / DAY_MS);

/** Signs a person in by their id at Google, with a new account the first time; gives the token of the new session. */
export async function signIn(db: Database, googleSub: string, now: number): Promise<string> {
  await db
    .prepare('INSERT INTO accounts (id, google_sub, created_at, seen_day) VALUES (?, ?, ?, ?) ON CONFLICT (google_sub) DO NOTHING')
    .bind(crypto.randomUUID(), googleSub, now, dayOf(now))
    .run();
  const token = randomToken();
  await db.batch([
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now),
    db
      .prepare('INSERT INTO sessions (token_hash, account_id, expires_at) SELECT ?, id, ? FROM accounts WHERE google_sub = ?')
      .bind(await sha256(token), now + SESSION_MS, googleSub),
  ]);
  return token;
}

/** The account a session token belongs to, or null when it has expired or never was; notes that it was seen today, and renews the session once a day. */
export async function accountOf(db: Database, token: string, now: number): Promise<Account | null> {
  const hash = await sha256(token);
  const row = await db
    .prepare('SELECT a.id, a.created_at, a.seen_day, s.expires_at, s.upload_mark FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = ? AND s.expires_at > ?')
    .bind(hash, now)
    .first<{ id: string; created_at: number; seen_day: number; expires_at: number; upload_mark: string | null }>();
  if (!row) return null;
  const today = dayOf(now);
  if (row.seen_day !== today) await db.prepare('UPDATE accounts SET seen_day = ? WHERE id = ?').bind(today, row.id).run();
  const renewed = row.expires_at <= now + SESSION_MS - DAY_MS;
  if (renewed) await db.prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?').bind(now + SESSION_MS, hash).run();
  return { id: row.id, createdAt: row.created_at, accepted: row.upload_mark, renewed };
}

/** Notes the mark of an upload taken from this browser. */
export async function noteUpload(db: Database, token: string, mark: string): Promise<void> {
  await db.prepare('UPDATE sessions SET upload_mark = ? WHERE token_hash = ?').bind(mark, await sha256(token)).run();
}

export async function signOut(db: Database, token: string): Promise<void> {
  await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
}

/** Deletes the account and everything that belongs to it, on every device. */
export async function deleteAccount(db: Database, id: string): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM parks WHERE account_id = ?').bind(id),
    db.prepare('DELETE FROM sessions WHERE account_id = ?').bind(id),
    db.prepare('DELETE FROM accounts WHERE id = ?').bind(id),
  ]);
}

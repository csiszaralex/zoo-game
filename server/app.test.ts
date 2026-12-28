import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SESSION_MS } from './accounts';
import { handle } from './app';
import type { Env } from './env';
import { localDb } from './localDb';
import { sha256 } from './tokens';

const SITE = 'https://game.example';
const DAY = 86_400_000;
let now: number;
let db: ReturnType<typeof localDb>;
let env: Env;
/** The browser's cookies. */
let jar: Map<string, string>;
/** What Google answers to a code: claims to put in the id token, or a status to refuse with. */
let google: (body: URLSearchParams) => Record<string, unknown> | number;
/** The nonce of the last sign-in started, as Google saw it. */
let asked: URLSearchParams;

beforeEach(() => {
  now = 20_000 * DAY;
  db = localDb();
  env = { DB: db, GOOGLE_CLIENT_ID: 'client', GOOGLE_CLIENT_SECRET: 'hidden' };
  jar = new Map();
  google = () => claims();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

const claims = (change: Record<string, unknown> = {}) => ({ iss: 'https://accounts.google.com', aud: 'client', sub: 'person-1', nonce: asked.get('nonce'), exp: now / 1000 + 60, ...change });
const jwt = (body: object) => `x.${Buffer.from(JSON.stringify(body)).toString('base64url')}.x`;

async function call(method: string, path: string, headers: Record<string, string> = method === 'GET' ? {} : { Origin: SITE }): Promise<Response> {
  const cookies = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
  const response = await handle(new Request(`${SITE}${path}`, { method, headers: { ...headers, Cookie: cookies } }), env, {
    now: () => now,
    fetch: async (_url, init) => {
      const answer = google(init!.body as URLSearchParams);
      return typeof answer === 'number' ? new Response('no', { status: answer }) : Response.json({ id_token: jwt(answer) });
    },
  });
  for (const c of response.headers.getSetCookie()) {
    expect(c).toMatch(/^__Host-[\w-]+=[^;]*; Path=\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Lax$/);
    const [, name, value, age] = /^([^=]+)=([^;]*); Path=\/; Max-Age=(\d+)/.exec(c)!;
    if (age === '0') jar.delete(name!);
    else jar.set(name!, value!);
  }
  return response;
}

const me = async () => (await call('GET', '/api/me')).json();
const count = (table: string) => (db.sqlite.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;
async function start(): Promise<void> {
  asked = new URL((await call('GET', '/api/auth/login')).headers.get('Location')!).searchParams;
}
const back = async (query = `code=abc&state=${asked.get('state')}`) => (await call('GET', `/api/auth/callback?${query}`)).headers.get('Location');
async function signIn(): Promise<void> {
  await start();
  expect(await back()).toBe('/?login=done');
}

describe('signing in', () => {
  it('goes to Google asking for the bare identity, and comes back signed in', async () => {
    let sent = new URLSearchParams();
    google = (body) => ((sent = body), claims());
    expect(await me()).toEqual({ available: true, account: null });
    await signIn();
    expect(asked.get('scope')).toBe('openid');
    expect(asked.get('redirect_uri')).toBe(`${SITE}/api/auth/callback`);
    expect(asked.get('code_challenge')).toBe(await sha256(sent.get('code_verifier')!));
    expect(await me()).toEqual({ available: true, account: { createdAt: now } });
    expect([...jar.keys()]).toEqual(['__Host-session']);
  });

  it('finds the same account again from another browser, and another person gets another one', async () => {
    await signIn();
    const first = now;
    jar.clear();
    now += DAY;
    await signIn();
    expect(await me()).toEqual({ available: true, account: { createdAt: first } });
    expect([count('accounts'), count('sessions')]).toEqual([1, 2]);
    google = () => claims({ sub: 'person-2' });
    jar.clear();
    await signIn();
    expect(count('accounts')).toBe(2);
  });

  it('keeps neither the session token nor anything but the id of the person', async () => {
    google = () => claims({ email: 'someone@example.com', name: 'Someone' });
    await signIn();
    const stored = JSON.stringify([db.sqlite.prepare('SELECT * FROM accounts').all(), db.sqlite.prepare('SELECT * FROM sessions').all()]);
    expect(stored).not.toContain(jar.get('__Host-session'));
    expect(stored).not.toMatch(/someone/i);
  });

  it('refuses an answer that does not belong to this sign-in', async () => {
    await start();
    expect(await back('code=abc&state=other')).toBe('/?login=failed');
    // The sign-in is used up: the right answer comes too late.
    expect(await back()).toBe('/?login=failed');
    for (const wrong of [{ iss: 'https://evil.example' }, { aud: 'other' }, { nonce: 'other' }, { exp: 1 }, { sub: '' }, { sub: undefined }]) {
      google = () => claims(wrong);
      await start();
      expect(await back()).toBe('/?login=failed');
    }
    google = () => 400;
    await start();
    expect(await back()).toBe('/?login=failed');
    expect([count('accounts'), jar.size]).toEqual([0, 0]);
  });

  it('comes back without a word of failure when the player turned back at Google', async () => {
    await start();
    expect(await back(`error=access_denied&state=${asked.get('state')}`)).toBe('/?login=cancelled');
  });
});

describe('an account', () => {
  it('signs out of this browser only', async () => {
    await signIn();
    const other = new Map(jar);
    jar.clear();
    await signIn();
    const old = new Map(jar);
    await call('POST', '/api/auth/logout');
    expect(jar.size).toBe(0);
    jar = old;
    expect(await me()).toEqual({ available: true, account: null });
    jar = other;
    expect(await me()).toMatchObject({ account: { createdAt: now } });
  });

  it('is signed out after SESSION_MS, and the old session is cleared away at the next sign-in', async () => {
    await signIn();
    now += SESSION_MS;
    expect(await me()).toEqual({ available: true, account: null });
    expect(jar.size).toBe(0);
    await signIn();
    expect(count('sessions')).toBe(1);
  });

  it('can be deleted with all its sessions, by its owner only', async () => {
    expect((await call('DELETE', '/api/account')).status).toBe(401);
    await signIn();
    jar.clear();
    await signIn();
    expect((await call('DELETE', '/api/account')).status).toBe(200);
    expect([count('accounts'), count('sessions'), jar.size]).toEqual([0, 0, 0]);
  });

  it('is noted as seen on each day it is used', async () => {
    const day = () => (db.sqlite.prepare('SELECT seen_day FROM accounts').get() as { seen_day: number }).seen_day;
    await signIn();
    expect(day()).toBe(20_000);
    now += 3 * DAY;
    await me();
    expect(day()).toBe(20_003);
  });
});

describe('the server', () => {
  it('changes nothing for another site', async () => {
    await signIn();
    for (const headers of [{}, { Origin: 'https://evil.example' }] as Record<string, string>[]) {
      expect((await call('DELETE', '/api/account', headers)).status).toBe(403);
      expect((await call('POST', '/api/auth/logout', headers)).status).toBe(403);
    }
    expect(await me()).toMatchObject({ account: { createdAt: now } });
  });

  it('says that there are no accounts until they are set up', async () => {
    for (const missing of ['DB', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'] as const) {
      env = { DB: db, GOOGLE_CLIENT_ID: 'client', GOOGLE_CLIENT_SECRET: 'hidden', [missing]: undefined };
      expect(await me()).toEqual({ available: false });
      expect((await call('GET', '/api/auth/login')).status).toBe(503);
    }
  });

  it('knows no other address', async () => {
    expect((await call('GET', '/api/nothing')).status).toBe(404);
  });
});

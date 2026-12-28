import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SESSION_MS } from './accounts';
import { handle } from './app';
import type { Env } from './env';
import { localDb } from './localDb';
import { MAX_PARK_LENGTH } from './parks';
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

async function call(method: string, path: string, headers: Record<string, string> = method === 'GET' ? {} : { Origin: SITE }, body?: string): Promise<Response> {
  const cookies = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
  const response = await handle(new Request(`${SITE}${path}`, { method, headers: { ...headers, Cookie: cookies }, body }), env, {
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
    expect(await me()).toEqual({ available: true, account: { id: expect.any(String) as string, createdAt: now, accepted: null, park: null } });
    expect([...jar.keys()]).toEqual(['__Host-session']);
  });

  it('finds the same account again from another browser, and another person gets another one', async () => {
    await signIn();
    const first = now;
    jar.clear();
    now += DAY;
    await signIn();
    expect(await me()).toMatchObject({ account: { createdAt: first } });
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

  it('stays signed in while it is used', async () => {
    await signIn();
    for (let i = 0; i < 3; i++) {
      now += SESSION_MS - DAY;
      expect(await me()).toMatchObject({ account: { id: expect.any(String) as string } });
    }
    // Once a day is enough.
    expect((await call('GET', '/api/me')).headers.getSetCookie()).toEqual([]);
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

describe('a park', () => {
  const park = { base: 0, mark: 'upload-1', version: 2, level: 7, coins: 120.5, playedAt: 5000, data: '{"a":1}' };
  const own = async () => ((await me()) as { account: { id: string } | null }).account?.id ?? 'nobody';
  const put = async (change: object = {}) => call('PUT', '/api/park', { Origin: SITE }, JSON.stringify({ ...park, account: await own(), ...change }));
  const get = async () => ((await (await call('GET', '/api/park')).json()) as { park: unknown }).park;

  it('is kept for its account, each upload building on the last one', async () => {
    await signIn();
    expect(await get()).toBeNull();
    expect(await (await put()).json()).toEqual({ rev: 1 });
    expect(await (await put({ base: 1, mark: 'upload-2', level: 8, data: 'second' })).json()).toEqual({ rev: 2 });
    const { base: _, data: __, ...info } = park;
    expect(await get()).toEqual({ ...info, rev: 2, mark: 'upload-2', level: 8, data: 'second' });
    expect(await me()).toMatchObject({ account: { park: { ...info, rev: 2, mark: 'upload-2', level: 8 } } });
  });

  it('is not overwritten by a device that has not seen it, which hears what is there', async () => {
    await signIn();
    await put();
    for (const base of [0, 2]) {
      const answer = await put({ base, mark: 'upload-late', data: 'late' });
      expect(answer.status).toBe(409);
      expect(await answer.json()).toMatchObject({ park: { rev: 1, mark: 'upload-1' } });
    }
    expect(await get()).toMatchObject({ data: park.data });
  });

  it('tells a browser which upload of its own arrived last, also after another device\'s', async () => {
    await signIn();
    await put();
    const first = new Map(jar);
    jar.clear();
    await signIn();
    await put({ base: 1, mark: 'upload-2' });
    expect(await me()).toMatchObject({ account: { accepted: 'upload-2' } });
    jar = first;
    expect(await me()).toMatchObject({ account: { accepted: 'upload-1', park: { mark: 'upload-2' } } });
    expect(await (await put({ base: 1, mark: 'upload-3' })).json()).toMatchObject({ accepted: 'upload-1' });
  });

  it('does not go to another account than the page believes in', async () => {
    await signIn();
    expect((await put({ account: 'other' })).status).toBe(403);
    expect(count('parks')).toBe(0);
  });

  it('is seen by nobody else, and goes with the account', async () => {
    expect((await put()).status).toBe(401);
    expect((await call('GET', '/api/park')).status).toBe(401);
    await signIn();
    await put();
    const owner = new Map(jar);
    jar.clear();
    google = () => claims({ sub: 'person-2' });
    await signIn();
    expect(await get()).toBeNull();
    jar = owner;
    expect((await call('PUT', '/api/park', {}, JSON.stringify(park))).status).toBe(403);
    await call('DELETE', '/api/account');
    expect(count('parks')).toBe(0);
  });

  it('is refused when it is broken or far too large', async () => {
    await signIn();
    for (const wrong of [{ base: -1 }, { base: null }, { mark: 'x' }, { coins: null }, { level: 1.5 }, { data: '' }, { data: 3 }]) expect((await put(wrong)).status).toBe(400);
    expect((await call('PUT', '/api/park', { Origin: SITE }, 'not json')).status).toBe(400);
    expect((await put({ data: 'x'.repeat(MAX_PARK_LENGTH + 1000) })).status).toBe(413);
    expect(count('parks')).toBe(0);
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

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { signIn } from '../../server/accounts';
import { handle } from '../../server/app';
import { localDb } from '../../server/localDb';
import { SAVE_VERSION, createNewGame, type GameState } from '../game';
import { openPark, pack, packAtOnce, unpack } from './pack';
import type { SyncRecord } from './record';
import { ASK_MS, createSync } from './sync';

const SITE = 'https://game.example';
let now: number;
let db: ReturnType<typeof localDb>;

beforeEach(() => {
  now = 1_800_000_000_000;
  db = localDb();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

/** A browser with its own game, record and cookie, talking to the real server code. */
async function device(coins: number | null, person: string | null = 'person') {
  const played = (c: number): GameState => ({ ...createNewGame(now, 'p', 1), coins: c, xp: 5 });
  const d = {
    game: coins === null ? createNewGame(now, 'p', 1) : played(coins),
    record: null as SyncRecord | null,
    copies: [] as number[],
    told: [] as string[],
    cookie: person === null ? '' : `__Host-session=${await signIn(db, person, now)}`,
    /** What happens to the requests: they arrive, never arrive, or arrive with the answer lost. */
    line: 'up' as 'up' | 'down' | 'noAnswer' | 'refused',
    requests: [] as string[],
    whileStoring: () => {},
    /** Whether writing the record fails. */
    full: false,
    sync: null as unknown as ReturnType<typeof createSync>,
    /** The page is loaded again: the memory is gone, the stored things stay. */
    open() {
      d.sync = createSync({
        now: () => now,
        game: () => d.game,
        replace: async (s) => {
          d.game = s;
          d.whileStoring();
        },
        copy: async (s) => void d.copies.push((JSON.parse(s) as GameState).coins),
        loadRecord: async () => structuredClone(d.record),
        saveRecord: async (r) => {
          if (d.full) throw new Error('disk full');
          d.record = structuredClone(r);
        },
        tell: (what) => void d.told.push(what),
        fetch: async (path, init) => {
          d.requests.push(`${init?.method ?? 'GET'} ${path as string}`);
          if (d.line === 'down') throw new TypeError('offline');
          if (d.line === 'refused') return new Response('<html>', { status: 403, headers: { 'Content-Type': 'text/html' } });
          const request = new Request(`${SITE}${path as string}`, { method: init?.method, body: init?.body, headers: { Origin: SITE, Cookie: d.cookie } });
          const answer = await handle(request, { DB: db, GOOGLE_CLIENT_ID: 'c', GOOGLE_CLIENT_SECRET: 's' }, { now: () => now, fetch });
          if (d.line === 'noAnswer') throw new TypeError('the page closed');
          return answer;
        },
      });
    },
    /** Opens the page as boot does. */
    async start(signedIn = false) {
      d.open();
      const taken = await d.sync.start(d.game, false, signedIn, async (s) => void (d.game = s));
      if (taken) d.game = taken;
      await d.sync.check();
      return taken !== null;
    },
    play(c: number) {
      d.game = played(c);
      d.sync.touch();
    },
    choice: () => d.sync.use.getState().choice,
  };
  return d;
}

const stored = async (): Promise<number | null> => {
  const row = db.sqlite.prepare('SELECT data FROM parks').get() as { data: string } | undefined;
  return row ? (await openPark(row.data)).coins : null;
};

describe('playing on two devices', () => {
  it('goes on with the park of the first on the second, and back', async () => {
    const laptop = await device(100);
    await laptop.start(true);
    expect(await stored()).toBe(100);
    laptop.play(200);
    await laptop.sync.tick();

    const phone = await device(null);
    expect(await phone.start(true)).toBe(true);
    expect(phone.game.coins).toBe(200);
    phone.play(300);
    await phone.sync.push(true);

    expect(await laptop.start()).toBe(true);
    expect(laptop.game.coins).toBe(300);
    expect([laptop.choice(), phone.choice(), laptop.copies, phone.copies]).toEqual([null, null, [], []]);
  });

  it('takes the other park into an open page that only stood there, and says so', async () => {
    const laptop = await device(100);
    await laptop.start(true);
    const phone = await device(null);
    await phone.start(true);
    phone.play(300);
    await phone.sync.tick();
    // Time passed on the laptop, which nobody touched.
    laptop.game = { ...laptop.game, coins: 101 };
    await laptop.sync.tick();
    expect(laptop.game.coins).toBe(101);
    now += ASK_MS;
    await laptop.sync.tick();
    expect(laptop.game.coins).toBe(300);
    expect(laptop.told).toEqual(['taken']);
  });

  /** Both were played since the last sync: 200 on the laptop, 300 on the phone, which uploaded first. */
  async function bothPlayed() {
    const laptop = await device(100);
    await laptop.start(true);
    const phone = await device(null);
    await phone.start(true);
    laptop.play(200);
    phone.play(300);
    await phone.sync.tick();
    await laptop.sync.tick();
    return { laptop, phone };
  }

  it('asks when both were played, and uploads nothing until the answer', async () => {
    const { laptop } = await bothPlayed();
    expect(laptop.choice()).toMatchObject({ there: { coins: 300 } });
    laptop.play(201);
    await laptop.sync.tick();
    expect([laptop.game.coins, await stored()]).toEqual([201, 300]);
    // Still asked after the page is loaded again.
    expect(await laptop.start()).toBe(false);
    expect(laptop.choice()).toMatchObject({ there: { coins: 300 } });
  });

  it('knows that a park woken from sleep was only played since then', async () => {
    const laptop = await device(100);
    await laptop.start(true);
    const phone = await device(null);
    await phone.start(true);
    now += 3_600_000;
    phone.play(5000);
    await phone.sync.tick();
    // The laptop wakes without a connection, and one click collects some coins.
    now += 3_600_000;
    laptop.line = 'down';
    await laptop.sync.back();
    const woken = now;
    laptop.play(130);
    now += 60_000;
    await laptop.sync.tick();
    laptop.line = 'up';
    await laptop.sync.back();
    expect(laptop.choice()).toMatchObject({ here: { coins: 130, since: woken }, there: { coins: 5000, playedAt: woken - 3_600_000 } });
  });

  it('tells when each was last played, not when the page was opened', async () => {
    const { laptop } = await bothPlayed();
    const played = now;
    now += 3_600_000;
    // As the start does: the time passes, and the park counts as seen.
    laptop.open();
    await laptop.sync.start(laptop.game, false, false, async () => {});
    laptop.game = { ...laptop.game, playedAt: now };
    await laptop.sync.check();
    expect(laptop.choice()).toMatchObject({ here: { coins: 200, playedAt: played }, there: { playedAt: played } });
  });

  it('keeps the park here when the player says so, and the other one as a copy', async () => {
    const { laptop, phone } = await bothPlayed();
    await laptop.sync.choose('here');
    expect([laptop.game.coins, laptop.copies, laptop.choice(), await stored()]).toEqual([200, [300], null, 200]);
    now += ASK_MS;
    await phone.sync.tick();
    expect(phone.game.coins).toBe(200);
  });

  it('goes on with the other park when the player says so, and keeps this one as a copy', async () => {
    const { laptop } = await bothPlayed();
    await laptop.sync.choose('there');
    expect([laptop.game.coins, laptop.copies, laptop.choice(), await stored()]).toEqual([300, [200], null, 300]);
    laptop.play(400);
    await laptop.sync.tick();
    expect(await stored()).toBe(400);
  });

  it('changes nothing when the answer cannot be carried out', async () => {
    const { laptop } = await bothPlayed();
    laptop.line = 'down';
    for (const which of ['here', 'there'] as const) await expect(laptop.sync.choose(which)).rejects.toThrow('offline');
    expect([laptop.game.coins, laptop.copies, laptop.choice() === null]).toEqual([200, [], false]);
    // Put off, the game goes on here and nothing is sent.
    laptop.sync.putOff();
    laptop.line = 'up';
    laptop.play(250);
    await laptop.sync.tick();
    expect(await stored()).toBe(300);
    laptop.sync.askAgain();
    expect([laptop.sync.use.getState().later, laptop.choice()]).toMatchObject([false, { here: { coins: 250 } }]);
  });

  it('asks when a device with a park of its own signs in to an account that has one', async () => {
    const laptop = await device(100);
    await laptop.start(true);
    const phone = await device(50);
    expect(await phone.start(true)).toBe(false);
    expect(phone.choice()).toMatchObject({ there: { coins: 100 } });
    expect(phone.game.coins).toBe(50);
  });
});

describe('a bad connection', () => {
  it('takes the other device\'s park without asking after a page that closed on its upload', async () => {
    const laptop = await device(100);
    await laptop.start(true);
    laptop.play(200);
    laptop.line = 'noAnswer';
    await laptop.sync.push(true);
    laptop.line = 'up';
    const phone = await device(null);
    await phone.start(true);
    expect(phone.game.coins).toBe(200);
    phone.play(300);
    await phone.sync.tick();
    expect(await laptop.start()).toBe(true);
    expect([laptop.game.coins, laptop.choice()]).toEqual([300, null]);
  });

  it('starts with the taken park even when that cannot be noted, and never sends the old one over it', async () => {
    const laptop = await device(100);
    await laptop.start(true);
    const phone = await device(null);
    await phone.start(true);
    phone.play(300);
    await phone.sync.tick();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    laptop.full = true;
    expect(await laptop.start()).toBe(true);
    expect(laptop.game.coins).toBe(300);
  });

  it('asks again after an answer that is not the server\'s', async () => {
    const d = await device(100);
    await d.start(true);
    d.open();
    d.line = 'refused';
    await d.sync.start(d.game, false, false, async () => {});
    expect(d.sync.use.getState().account).toBe('unknown');
    d.play(200);
    d.line = 'up';
    await d.sync.tick();
    expect(await stored()).toBe(200);
  });

  it('sends a long park packed ahead at once when the page closes, and the last step at the next upload', async () => {
    const d = await device(100);
    await d.start(true);
    const long = { ...createNewGame(now, 'p', 1), xp: 5, playerId: 'x'.repeat(70_000) };
    d.game = { ...long, coins: 500 };
    d.sync.touch();
    await d.sync.prepare();
    d.game = { ...long, coins: 501 };
    d.sync.touch();
    const before = d.requests.length;
    const sent = d.sync.push(true);
    // Before anything had time to answer.
    expect(d.requests.slice(before)).toEqual(['PUT /api/park']);
    await sent;
    expect(await stored()).toBe(500);
    await d.sync.tick();
    expect(await stored()).toBe(501);
  });

  it('does not take an own upload for another device\'s when its answer was lost', async () => {
    const d = await device(100);
    await d.start(true);
    d.play(200);
    d.line = 'noAnswer';
    await d.sync.push(true);
    expect(await stored()).toBe(200);
    d.line = 'up';
    await d.start();
    expect([d.choice(), d.game.coins, d.record]).toMatchObject([null, 200, { rev: 2, touched: false, attempts: [] }]);
    // The same while the page stays open and the player goes on.
    d.play(300);
    d.line = 'noAnswer';
    await d.sync.push();
    d.play(400);
    d.line = 'up';
    await d.sync.push();
    expect(d.choice()).toBeNull();
    await d.sync.push();
    expect(await stored()).toBe(400);
  });

  it('starts the game with the park here, and uploads once there is a connection', async () => {
    const d = await device(100);
    await d.start(true);
    d.line = 'down';
    expect(await d.start()).toBe(false);
    d.play(200);
    await d.sync.tick();
    expect(d.sync.use.getState().account).toBe('unknown');
    d.line = 'up';
    now += ASK_MS;
    await d.sync.tick();
    expect(await stored()).toBe(200);
    expect(d.sync.use.getState()).toMatchObject({ account: 'in', trouble: null, syncedAt: now });
  });

  it('leaves the park alone while the page closes twice in a row', async () => {
    const d = await device(100);
    await d.start(true);
    d.play(200);
    await Promise.all([d.sync.push(true), d.sync.push(true)]);
    expect([await stored(), d.choice()]).toEqual([200, null]);
  });
});

it('does not forget what the player did while another park was being stored', async () => {
  const laptop = await device(100);
  await laptop.start(true);
  const phone = await device(null);
  await phone.start(true);
  phone.play(300);
  await phone.sync.tick();
  laptop.whileStoring = () => laptop.play(301);
  await laptop.sync.check();
  expect(laptop.record).toMatchObject({ touched: true });
  await laptop.sync.tick();
  expect(await stored()).toBe(301);
});

describe('the account', () => {
  it('is not needed: a browser that never signed in asks once and sends nothing', async () => {
    const d = await device(100, null);
    await d.start();
    d.play(200);
    now += ASK_MS;
    await d.sync.tick();
    await d.sync.back();
    expect(d.requests).toEqual(['GET /api/me']);
    expect(d.sync.use.getState().account).toBe('out');
  });

  it('signs out with the last steps uploaded, and goes on at the next sign-in', async () => {
    const d = await device(100);
    await d.start(true);
    d.play(200);
    await d.sync.signOut();
    expect([await stored(), d.sync.use.getState().account, d.told]).toEqual([200, 'out', []]);
    d.play(300);
    await d.sync.tick();
    expect(await stored()).toBe(200);
    d.cookie = `__Host-session=${await signIn(db, 'person', now)}`;
    await d.start(true);
    expect([await stored(), d.choice()]).toEqual([300, null]);
  });

  it('can be deleted; the park stays here', async () => {
    const d = await device(100);
    await d.start(true);
    await d.sync.deleteAccount();
    expect([await stored(), d.record, d.game.coins, d.sync.use.getState().account]).toEqual([null, null, 100, 'out']);
  });

  it('of another person does not get this park over its own without a word', async () => {
    const d = await device(100);
    await d.start(true);
    const other = await device(700, 'other');
    await other.start(true);
    d.cookie = other.cookie;
    await d.start(true);
    expect(d.choice()).toMatchObject({ there: { coins: 700 } });
  });

  it('that is signed out elsewhere stops the uploads', async () => {
    const d = await device(100);
    await d.start(true);
    db.sqlite.exec('DELETE FROM sessions');
    d.play(200);
    await d.sync.tick();
    expect([d.sync.use.getState().account, d.told]).toEqual(['out', ['signedOut']]);
    // Told once.
    await d.start();
    expect(d.told).toEqual(['signedOut']);
  });

  it('a new game in place of an unreadable save does not overwrite the good park of the server', async () => {
    const d = await device(100);
    await d.start(true);
    await d.sync.forget();
    d.game = createNewGame(now, 'p', 2);
    await d.start();
    expect([await stored(), d.game.coins]).toEqual([100, 100]);
    // The same when the browser lost the park but not the record.
    d.open();
    expect(await d.sync.start(createNewGame(now, 'p', 3), true, false, async () => {})).toMatchObject({ coins: 100 });
  });
});

it('asks for a reload, and takes and sends nothing, when another device has a newer version of the game', async () => {
  const d = await device(100);
  await d.start(true);
  db.sqlite.exec(`UPDATE parks SET rev = 2, version = ${SAVE_VERSION + 1}`);
  await d.sync.check();
  await d.sync.check();
  d.play(200);
  await d.sync.tick();
  expect([d.game.coins, d.told, d.choice(), d.sync.use.getState().trouble]).toEqual([200, ['newer'], null, 'newer']);
  expect(await stored()).toBe(100);
});

it('packs a park and opens it again', async () => {
  const text = JSON.stringify({ name: 'Őzike 🦌', long: 'x'.repeat(100_000) });
  const packed = await pack(text);
  expect(packed.length).toBeLessThan(1000);
  expect(await unpack(packed)).toBe(text);
  expect(packAtOnce(text)).toBeNull();
  expect(packAtOnce('{"a":1}')).toBe('{"a":1}');
});

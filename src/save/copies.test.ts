import 'fake-indexeddb/auto';
import { clear, get, keys, set } from 'idb-keyval';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createNewGame } from '../game';
import type { GameState } from '../game';
import { copyBefore, createSaveWriter, listCopies } from './copies';
import { SAVE_KEY, saveGame } from './storage';

/** Noon on a day of December 2026, local time. */
const noon = (day: number) => new Date(2026, 11, day, 12).getTime();
const withCoins = (coins: number): GameState => ({ ...createNewGame(0, 'p1', 1), coins });
const listed = async () => (await listCopies()).map((c) => [c.kind, c.at, typeof c.state === 'string' ? null : c.state.coins]);

beforeEach(async () => {
  await clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createSaveWriter', () => {
  it('keeps the last save of the day before, once a day, before writing over it', async () => {
    let at = noon(1);
    const write = createSaveWriter(() => at);
    await write(withCoins(1));
    await write(withCoins(2));
    expect(await listed()).toEqual([]);
    at = noon(2);
    await write(withCoins(3));
    await write(withCoins(4));
    expect(await listed()).toEqual([['daily', noon(2), 2]]);
    expect(await get(SAVE_KEY)).toBe(JSON.stringify(withCoins(4)));
  });

  it('makes no second copy the same day after a reload', async () => {
    await saveGame(withCoins(1));
    await createSaveWriter(() => noon(2))(withCoins(2));
    await createSaveWriter(() => noon(2) + 1000)(withCoins(3));
    expect(await listed()).toEqual([['daily', noon(2), 1]]);
  });

  it('keeps the three newest daily copies', async () => {
    for (const day of [1, 2, 3, 4, 5, 9]) await createSaveWriter(() => noon(day))(withCoins(day));
    expect(await listed()).toEqual([
      ['daily', noon(9), 5],
      ['daily', noon(5), 4],
      ['daily', noon(4), 3],
    ]);
  });

  it('drops copies dated in the future first, so a clock once set ahead does not push out the new ones', async () => {
    for (const day of [20, 21, 22]) await set(`save-daily-${noon(day)}`, JSON.stringify(withCoins(day)));
    await saveGame(withCoins(1));
    await createSaveWriter(() => noon(2))(withCoins(2));
    expect((await listed()).map(([, at]) => at)).toContain(noon(2));
    expect(await listed()).toHaveLength(3);
  });

  it('makes no daily copy of an unreadable save', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await set(SAVE_KEY, '{not json');
    await createSaveWriter(() => noon(2))(withCoins(2));
    expect(await listed()).toEqual([]);
  });

  it('keeps a save of an older version as it was before writing over it, and the last two such', async () => {
    for (const day of [1, 2, 3]) {
      const old = JSON.stringify({ ...withCoins(day), version: 1 });
      await set(SAVE_KEY, old);
      const write = createSaveWriter(() => noon(day));
      await write(withCoins(10 * day));
      await write(withCoins(10 * day + 1));
      expect((await listCopies()).find((c) => c.kind === 'beforeUpdate')).toMatchObject({ at: noon(day), raw: old });
    }
    expect((await listed()).filter(([kind]) => kind === 'beforeUpdate')).toEqual([
      ['beforeUpdate', noon(3), 3],
      ['beforeUpdate', noon(2), 2],
    ]);
  });

  it('still saves when the copy fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await saveGame(withCoins(1));
    const put = Reflect.get(IDBObjectStore.prototype, 'put') as (this: IDBObjectStore, value: unknown, key?: IDBValidKey) => IDBRequest<IDBValidKey>;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, value: unknown, key?: IDBValidKey) {
      if (typeof key === 'string' && key.startsWith('save-daily-')) throw new Error('no copy');
      return put.call(this, value, key);
    });
    await createSaveWriter(() => noon(2))(withCoins(2));
    expect(await get(SAVE_KEY)).toBe(JSON.stringify(withCoins(2)));
  });
});

describe('copyBefore', () => {
  it('keeps only the game before the last import', async () => {
    await copyBefore('beforeImport', withCoins(1), noon(1));
    await copyBefore('beforeImport', withCoins(2), noon(2));
    expect(await listed()).toEqual([['beforeImport', noon(2), 2]]);
  });

  it('keeps the last three games before a new one, and an import does not take them', async () => {
    for (const day of [1, 2, 3, 4]) await copyBefore('beforeNew', withCoins(day), noon(day));
    await copyBefore('beforeImport', withCoins(5), noon(5));
    expect(await listed()).toEqual([
      ['beforeImport', noon(5), 5],
      ['beforeNew', noon(4), 4],
      ['beforeNew', noon(3), 3],
      ['beforeNew', noon(2), 2],
    ]);
  });
});

describe('listCopies', () => {
  it('lists every kind, the newest first, with the state of the readable ones, and nothing else', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await saveGame(withCoins(9));
    await set('something-else', 'x');
    await set(`save-corrupt-${noon(1)}-1`, '{not json');
    await set(`save-daily-${noon(3)}`, JSON.stringify(withCoins(3)));
    await copyBefore('beforeImport', withCoins(2), noon(2));
    expect(await listed()).toEqual([
      ['daily', noon(3), 3],
      ['beforeImport', noon(2), 2],
      ['setAside', noon(1), null],
    ]);
    expect((await listCopies())[2]).toMatchObject({ key: `save-corrupt-${noon(1)}-1`, raw: '{not json' });
    expect(await keys()).toHaveLength(5);
  });
});

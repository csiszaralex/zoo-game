import { create } from 'zustand';
import type { Me } from '../../server/app';
import type { ParkInfo } from '../../server/parks';
import { SAVE_VERSION, type GameState } from '../game';
import { NewerSaveError } from '../save/migrate';
import { infoOf, openPark, pack, packAtOnce, unpack } from './pack';
import { arrived, confirmed, isUntouched, playedSince, sending, stepOf, touchedAt, type SyncRecord } from './record';

/** While the player plays, the park is uploaded this often. */
export const UPLOAD_MS = 60_000;
/** An open page where nobody plays asks this often whether another device has. */
export const ASK_MS = 5 * 60_000;
/** Coming back to the page asks again after this long. */
const BACK_MS = 30_000;
/** The start waits this long for the server at most; the game then starts with the park here. */
export const START_WAIT_MS = 5000;

export interface SyncState {
  /** unknown: the server has not answered yet; none: there are no accounts here. */
  account: 'unknown' | 'none' | 'out' | 'in';
  /** newer: another device has a newer version of the game, so this page has to be loaded again. */
  trouble: null | 'failed' | 'newer';
  syncedAt: number | null;
  /** Both this park and the server's (`there`) were played; nothing is uploaded until the player picks one. `since`: playedSince. */
  choice: { here: ReturnType<typeof infoOf> & { since: number | null }; there: ParkInfo } | null;
  /** The player put the choice off, as it could not be carried out; the game goes on here meanwhile. */
  later: boolean;
}

export type SyncNews = 'taken' | 'newer' | 'signedOut';

/** What the sync needs from the browser and the game; the tests give their own. */
export interface SyncOutside {
  fetch: typeof fetch;
  now(): number;
  game(): GameState;
  /** Puts another park in place of the running one; resolves once it is stored. */
  replace(state: GameState): Promise<void>;
  /** Keeps the park that was not chosen among the earlier saves. */
  copy(save: string): Promise<void>;
  loadRecord(): Promise<SyncRecord | null>;
  saveRecord(record: SyncRecord | null): Promise<void>;
  /** Tells the player what happened by itself. */
  tell(what: SyncNews): void;
}

/** Thrown when the server says that this browser is signed out. */
class SignedOutError extends Error {}

/** Keeps the park of a signed-in player the same on every device; stepOf decides what to do. */
export function createSync(outside: SyncOutside) {
  const use = create<SyncState>()(() => ({ account: 'unknown', trouble: null, syncedAt: null, choice: null, later: false }));
  let record: SyncRecord | null = null;
  /** The signed-in account's id. */
  let account: string | null = null;
  let askedAt = -Infinity;
  /** When the player last did something here. The state's playedAt also moves while the page only stands open. */
  let playedAt: number | null = null;
  /** Goes up with everything the player does. */
  let changes = 0;
  /** A long park packed ahead, for a page that closes: packing takes time (prepare). */
  let ready: { data: string; info: ReturnType<typeof infoOf>; changes: number } | null = null;
  /** The last job started; they run one after the other. */
  let jobs: Promise<unknown> = Promise.resolve();
  let running = 0;

  const remember = async (next: SyncRecord | null): Promise<void> => {
    record = next;
    await outside.saveRecord(next);
  };

  const call = async (path: string, init?: RequestInit): Promise<Response> => {
    const response = await outside.fetch(path, init);
    if (response.status === 401) throw new SignedOutError();
    return response;
  };

  const infoHere = () => ({ ...infoOf(outside.game()), ...(playedAt !== null && { playedAt }) });
  const askPlayer = (there: ParkInfo) => use.setState({ choice: { here: { ...infoHere(), since: record && playedSince(record) }, there }, later: false });

  const synced = () => use.setState({ trouble: null, syncedAt: outside.now() });
  const signedOut = () => {
    account = null;
    use.setState({ account: 'out', trouble: null, choice: null, later: false });
    // The player believes the park is safe on the server, so a session that ended by itself is told, once.
    if (!record || record.left) return;
    outside.tell('signedOut');
    remember({ ...record, left: true }).catch((err: unknown) => console.error('Noting the sign-out failed', err));
  };
  const failed = (err: unknown) => {
    if (err instanceof SignedOutError) return signedOut();
    if (err instanceof NewerSaveError) {
      if (use.getState().trouble !== 'newer') outside.tell('newer');
      use.setState({ trouble: 'newer' });
      return;
    }
    console.warn('Syncing the park failed', err);
    use.setState({ trouble: 'failed' });
  };

  /** Runs `job` after the ones before it. The first one starts at once, as a closing page needs. */
  const queue = <T>(job: () => Promise<T>): Promise<T> => {
    const mine = running === 0 ? job() : jobs.then(job);
    running++;
    const over = () => {
      running--;
    };
    jobs = mine.then(over, over);
    return mine;
  };

  /** Asks who is signed in; gives the server's park, or undefined when nobody is. */
  const ask = async (signal?: AbortSignal): Promise<ParkInfo | null | undefined> => {
    const response = await outside.fetch('/api/me', { signal });
    if (!response.ok) throw new Error(`/api/me: ${response.status}`);
    // Without the server (a development page) the game's own page answers instead.
    const isAnswer = response.headers.get('Content-Type')?.includes('json') ?? false;
    const me: Me = isAnswer ? ((await response.json()) as Me) : { available: false };
    askedAt = outside.now();
    account = me.available ? (me.account?.id ?? null) : null;
    if (me.available && !me.account) signedOut();
    else use.setState({ account: me.available ? 'in' : 'none' });
    if (!me.available || !me.account) return undefined;
    if (record && record.account !== account) await remember(null);
    if (record) {
      const known = confirmed(record, me.account.park, me.account.accepted);
      if (known !== record || record.left) await remember({ ...known, left: false });
    }
    return me.account.park;
  };

  const download = async (signal?: AbortSignal): Promise<{ info: ParkInfo; data: string }> => {
    const response = await call('/api/park', { signal });
    if (!response.ok) throw new Error(`/api/park: ${response.status}`);
    const { park } = (await response.json()) as { park: (ParkInfo & { data: string }) | null };
    if (!park) throw new Error('/api/park: there is no park');
    const { data, ...info } = park;
    return { info, data };
  };

  const upload = async (closing: boolean): Promise<void> => {
    if (!account) return;
    const text = JSON.stringify(outside.game());
    const info = infoHere();
    const who = account;
    const mark = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
    const base = record?.rev ?? 0;
    const plain = closing ? packAtOnce(text) : null;
    const packed = closing && plain === null ? ready : null;
    // Noted before sending, or an upload whose answer is lost would look like another device's.
    const noted = remember(sending(record ?? { account: who, rev: base, touched: false, attempts: [] }, mark, packed !== null && packed.changes !== changes));
    let data = plain ?? packed?.data ?? null;
    if (data === null) {
      await noted;
      data = await pack(text);
    }
    const sent = call('/api/park', { method: 'PUT', body: JSON.stringify({ account: who, base, mark, ...(packed?.info ?? info), data }), keepalive: closing });
    const [response] = await Promise.all([sent, noted]);
    if (response.ok) {
      const { rev } = (await response.json()) as { rev: number };
      if (record) await remember(arrived(record, mark, rev));
      synced();
      return;
    }
    if (response.status === 403) {
      // Somebody else signed in in this browser; the next tick asks who.
      askedAt = -Infinity;
      use.setState({ account: 'unknown' });
    }
    if (response.status !== 409) throw new Error(`PUT /api/park: ${response.status}`);
    const { park, accepted } = (await response.json()) as { park: ParkInfo | null; accepted: string | null };
    if (record) await remember(confirmed(record, park, accepted));
    await settle(park);
  };

  /** Takes the server's park in place of the one here, unless the player touched that meanwhile. */
  const take = async (): Promise<void> => {
    const { info, data } = await download();
    const state = await openPark(data);
    if (record ? record.touched : !isUntouched(outside.game())) return askPlayer(info);
    await begin(state, info);
    outside.tell('taken');
  };

  /** Goes on with a park of the server. The record comes after the park is stored: the other way round a crash between would pass off the old park as the new one. */
  const begin = async (state: GameState, info: ParkInfo): Promise<void> => {
    ready = null;
    playedAt = info.playedAt;
    const before = ++changes;
    await outside.replace(state);
    // The player may have done something already while the park was being stored.
    if (account) await remember({ account, rev: info.rev, touched: changes !== before, attempts: [] });
    synced();
  };

  /** Does what stepOf says about the server's park. */
  const settle = async (park: ParkInfo | null): Promise<void> => {
    if (!account) return;
    const step = stepOf(record, park, isUntouched(outside.game()));
    // The player cannot go on with a park this page cannot open; after a reload it can.
    if (park && (step === 'ask' || step === 'take') && park.version > SAVE_VERSION) throw new NewerSaveError(`the server's park has version ${park.version}`);
    if (step === 'ask' && park) return askPlayer(park);
    if (step === 'take') return take();
    // Known from here on, so that the player's next step is noticed.
    record ??= { account, rev: 0, touched: step === 'upload', attempts: [] };
    if (step === 'upload') {
      if (!park && record.rev > 0) record = { ...record, rev: 0 };
      return upload(false);
    }
    await remember(record);
    synced();
  };

  const check = () =>
    queue(async () => {
      if (use.getState().choice) return;
      const park = await ask();
      if (park !== undefined) await settle(park);
    }).catch(failed);

  const push = (closing = false) =>
    queue(async () => {
      const { choice, trouble } = use.getState();
      if (!account || choice || trouble === 'newer' || !record || (!record.touched && record.attempts.length === 0)) return;
      await upload(closing);
    }).catch(failed);

  return {
    use,

    /**
     * Before the game starts: gives the server's newer park to start with, stored already with `store`, or null to go on
     * with the one here. Asks the server only when this browser has synced before or the player has just signed in.
     */
    async start(here: GameState, isNew: boolean, signedIn: boolean, store: (state: GameState) => Promise<void>): Promise<GameState | null> {
      playedAt = here.playedAt;
      try {
        record = await outside.loadRecord();
        // A record without its park would pass a new game off as the synced one.
        if (record && isNew) await remember(null);
        else if ((!record || record.left) && !signedIn) return null;
        const signal = AbortSignal.timeout(START_WAIT_MS);
        const park = await ask(signal);
        if (!park || stepOf(record, park, isUntouched(here)) !== 'take') {
          // The rest is done once the game runs.
          askedAt = -Infinity;
          return null;
        }
        const { info, data } = await download(signal);
        const state = await openPark(data);
        await store(state);
        playedAt = info.playedAt;
        synced();
        // From here on the game starts with this park whatever happens. Without the new record the next start takes it again.
        if (account) await remember({ account, rev: info.rev, touched: false, attempts: [] }).catch((err: unknown) => console.error('Noting the taken park failed', err));
        return state;
      } catch (err) {
        askedAt = -Infinity;
        console.warn('The game starts without the server', err);
        return null;
      }
    },

    /** Once a game nobody has played replaces the one here outside the player's wish (an unreadable save). */
    forget: () => remember(null),

    /** The player did something in the park, or replaced it. */
    touch: (): void => {
      playedAt = outside.now();
      changes++;
      if (!record || record.touched) return;
      remember(touchedAt(record, playedAt)).catch((err: unknown) => console.error('Noting the change for the sync failed', err));
    },

    check,
    push,

    /** Packs a park too long to be sent as it is, so a closing page has it ready. Called every few seconds. */
    async prepare(): Promise<void> {
      if (use.getState().account !== 'in' || !record?.touched || ready?.changes === changes) return;
      const text = JSON.stringify(outside.game());
      const at = changes;
      const info = infoHere();
      if (packAtOnce(text) !== null) return;
      const data = await pack(text);
      // Another park may have come meanwhile.
      if (changes === at) ready = { data, info, changes: at };
    },

    /** Puts the choice off, and brings it back with the park here as it is by then. */
    putOff: (): void => use.setState({ later: true }),
    askAgain: (): void => {
      const { choice } = use.getState();
      if (choice) askPlayer(choice.there);
    },

    /** Every UPLOAD_MS while the page is on screen. */
    tick(): Promise<void> {
      const { account: who } = use.getState();
      if (who === 'none' || who === 'out') return Promise.resolve();
      const waiting = record !== null && (record.touched || record.attempts.length > 0);
      if (who === 'in' && waiting) return push();
      return outside.now() - askedAt >= ASK_MS ? check() : Promise.resolve();
    },

    /** The player looks at the page again. */
    back(): Promise<void> {
      const { account: who } = use.getState();
      return who === 'none' || who === 'out' || outside.now() - askedAt < BACK_MS ? Promise.resolve() : check();
    },

    /** The player's answer to `choice`. The other park is kept as a copy. Rejects, changing nothing, when that or the server fails. */
    choose: (which: 'here' | 'there') =>
      queue(async () => {
        if (!account) return;
        try {
          const { info, data } = await download();
          if (which === 'there') {
            const state = await openPark(data);
            await outside.copy(JSON.stringify(outside.game()));
            await begin(state, info);
            use.setState({ choice: null });
          } else {
            // Even a park that cannot be opened is kept, as it is.
            await outside.copy(await unpack(data).catch(() => data));
            await remember({ account, rev: info.rev, touched: true, attempts: [] });
            use.setState({ choice: null });
            // A failed upload is tried again by tick.
            await upload(false).catch(failed);
          }
        } catch (err) {
          if (err instanceof SignedOutError || err instanceof NewerSaveError) failed(err);
          throw err;
        }
      }),

    /** Signs out of this browser; the park stays here and is uploaded first. */
    signOut: async (): Promise<void> => {
      await push();
      const response = await outside.fetch('/api/auth/logout', { method: 'POST' });
      if (!response.ok) throw new Error(`/api/auth/logout: ${response.status}`);
      if (record) await remember({ ...record, left: true });
      signedOut();
    },

    /** Deletes the account with its park on the server; the park here stays. */
    deleteAccount: () =>
      queue(async () => {
        const response = await call('/api/account', { method: 'DELETE' });
        if (!response.ok) throw new Error(`DELETE /api/account: ${response.status}`);
        await remember(null);
        signedOut();
      }),
  };
}

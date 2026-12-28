import { beforeEach, expect, it, vi } from 'vitest';
import { keptFiles, workerText } from './build';

type Answer = Response | Promise<Response>;

const text = (body: string, type = 'text/javascript') => new Response(body, { headers: { 'Content-Type': type } });

/** The browser's cache storage as far as worker.js uses it, in memory; it outlives the workers, as in a browser. */
class Caches {
  readonly all = new Map<string, Map<string, Response>>();
  async open(name: string) {
    const files = this.all.get(name) ?? new Map<string, Response>();
    this.all.set(name, files);
    const of = (r: string | { url: string }) => new URL(typeof r === 'string' ? r : r.url, 'https://zoo.test').href;
    return {
      match: async (r: string | { url: string }) => files.get(of(r))?.clone(),
      put: async (r: string | { url: string }, answer: Response) => void files.set(of(r), answer),
      keys: async () => [...files.keys()].map((url) => ({ url })),
      delete: async (r: { url: string }) => files.delete(r.url),
    };
  }
  keys = async () => [...this.all.keys()];
  delete = async (name: string) => this.all.delete(name);
}

let caches: Caches;
let server: ReturnType<typeof vi.fn<(address: string) => Answer>>;

function worker(page: string, files: string[]) {
  const listeners = new Map<string, (event: unknown) => void>();
  const self = {
    location: { origin: 'https://zoo.test' },
    addEventListener: (type: string, fn: (event: unknown) => void) => void listeners.set(type, fn),
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
  };
  const fetch = async (r: string | { url: string }) => server(typeof r === 'string' ? r : r.url.replace('https://zoo.test', ''));
  // oxlint-disable-next-line typescript/no-implied-eval -- the built worker is one script text, run here as the browser would.
  new Function('self', 'caches', 'fetch', workerText(page, files))(self, caches, fetch);
  const wait = (type: string) =>
    new Promise<unknown>((resolve) => listeners.get(type)!({ waitUntil: (p: Promise<unknown>) => resolve(p) }));
  return {
    start: async () => {
      await wait('install');
      await wait('activate');
    },
    /** What the page gets, or null when the worker leaves the request to the browser. */
    ask: async (path: string, mode = 'cors', method = 'GET'): Promise<string | null> => {
      let answer: Promise<Response> | null = null;
      listeners.get('fetch')!({ request: { url: `https://zoo.test${path}`, mode, method }, respondWith: (p: Promise<Response>) => (answer = p) });
      return answer && (await (answer as Promise<Response>)).text();
    },
  };
}

const offline = () => server.mockImplementation(() => Promise.reject(new TypeError('no connection')));

beforeEach(() => {
  caches = new Caches();
  server = vi.fn((address: string): Answer => text(`server ${address}`));
});

it('starts without a connection from the page and the files of its own version', async () => {
  const w = worker('page 1', ['/assets/a.js', '/models/zebra.glb?v=1']);
  await w.start();
  offline();
  expect(await w.ask('/', 'navigate')).toBe('page 1');
  expect(await w.ask('/?login=done', 'navigate')).toBe('page 1');
  expect(await w.ask('/models/zebra.glb?v=1')).toBe('server /models/zebra.glb?v=1');
});

it('opens the server’s page while there is one, and the kept one when the server fails or is slow', async () => {
  const w = worker('page 1', []);
  await w.start();
  expect(await w.ask('/', 'navigate')).toBe('server /');
  server.mockImplementation(() => ({ ok: false, type: 'opaqueredirect', text: async () => 'elsewhere' }) as Response);
  expect(await w.ask('/', 'navigate')).toBe('elsewhere');
  server.mockImplementation(() => new Response('down', { status: 503 }));
  expect(await w.ask('/', 'navigate')).toBe('page 1');
  vi.useFakeTimers();
  server.mockImplementation(() => new Promise<Response>(() => {}));
  const slow = w.ask('/', 'navigate');
  await vi.advanceTimersByTimeAsync(4000);
  vi.useRealTimers();
  expect(await slow).toBe('page 1');
});

it('leaves the accounts, the other pages and everything but reading to the browser', async () => {
  const w = worker('page 1', []);
  await w.start();
  expect(await w.ask('/api/me')).toBeNull();
  expect(await w.ask('/api/auth/login', 'navigate')).toBeNull();
  expect(await w.ask('/adatvedelem', 'navigate')).toBeNull();
  expect(await w.ask('/', 'cors', 'POST')).toBeNull();
});

it('a new version fetches only what has changed, and keeps the version before for a page still open', async () => {
  await worker('page 1', ['/a?v=1', '/b?v=1']).start();
  server.mockClear();
  const second = worker('page 2', ['/a?v=1', '/b?v=2']);
  await second.start();
  expect(server.mock.calls).toEqual([['/b?v=2']]);
  // One that fails in between does not push out the version before.
  server.mockImplementation(() => new Response('', { status: 404 }));
  await expect(worker('page x', ['/c?v=1']).start()).rejects.toThrow('/c?v=1');
  server.mockImplementation((address) => text(`server ${address}`));
  await worker('page 3', ['/a?v=1', '/b?v=3']).start();
  const files = [...caches.all.get('wildnest-files')!.keys()].map((url) => url.replace('https://zoo.test', ''));
  expect(files.sort()).toEqual(['/a?v=1', '/b?v=2', '/b?v=3']);
  expect(caches.all.size).toBe(3);
  offline();
  expect(await second.ask('/b?v=2')).toBe('server /b?v=2');
});

it('is not installed when a file is missing, also when the host answers with the game’s page, and the next try goes on', async () => {
  server.mockImplementation((address) => (address === '/b?v=1' ? text('<p>page</p>', 'text/html; charset=utf-8') : text(address)));
  await expect(worker('page 1', ['/a?v=1', '/b?v=1']).start()).rejects.toThrow('/b?v=1');
  server.mockClear();
  server.mockImplementation((address) => text(address));
  await worker('page 1', ['/a?v=1', '/b?v=1']).start();
  expect(server.mock.calls).toEqual([['/b?v=1']]);
});

it('keeps the files in the folders of public/, by the address the game asks for them', () => {
  expect(keptFiles({ '/models/zebra.glb': '12', '/brand/share.jpg': '34', '/_headers': '56', '/feltetelek.html': '78' })).toEqual(['/models/zebra.glb?v=12']);
});

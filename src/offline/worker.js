/* global OFFLINE */
// The service worker: keeps the whole game in the browser, so it starts without a connection too. The build puts
// `const OFFLINE = { version, page, files }` before this text (src/offline/build.ts): the page itself as text, so it always belongs
// to the files beside it, and the address of every file, each with its content's hash in it.

const PREFIX = 'wildnest-';
/** The files of every kept version together: their addresses carry their content's hash, so versions share what has not changed. */
const FILES = `${PREFIX}files`;
/** What belongs to this version alone: its page, and the list of its files under LIST. */
const NAME = PREFIX + OFFLINE.version;
const LIST = '/kept-files';
/** How many versions stay: a page still open from the version before may yet ask for its files. */
const KEPT = 2;
/** How long the page waits for the server before the kept one starts, on a connection that only seems to work. */
const PAGE_WAIT_MS = 4000;
/** How many files are asked for at once. */
const AT_ONCE = 8;

async function fetchFile(address) {
  const response = await fetch(address);
  // The host answers an address it does not know with the game's page, so after a newer deployment an older file may be that.
  if (!response.ok || (response.headers.get('Content-Type') ?? '').startsWith('text/html')) throw new Error(`${address} is not there`);
  return response;
}

/** All or nothing: a version gets its own cache only once every file is there. The next try goes on from what has arrived. */
async function install() {
  const files = await caches.open(FILES);
  const left = [...OFFLINE.files];
  const work = async () => {
    for (let address = left.pop(); address !== undefined; address = left.pop()) {
      if (!(await files.match(address, { ignoreVary: true }))) await files.put(address, await fetchFile(address));
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  const own = await caches.open(NAME);
  await own.put(LIST, new Response(JSON.stringify(OFFLINE.files)));
  await own.put('/', new Response(OFFLINE.page, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
  await self.skipWaiting();
}

/** Drops the versions before the last KEPT and the files only they had. */
async function activate() {
  const before = (await caches.keys()).filter((name) => name.startsWith(PREFIX) && name !== NAME && name !== FILES);
  const dropped = before.slice(0, Math.max(0, before.length - (KEPT - 1)));
  await Promise.all(dropped.map((name) => caches.delete(name)));
  const needed = new Set(OFFLINE.files);
  for (const name of before.filter((n) => !dropped.includes(n))) {
    const list = await (await caches.open(name)).match(LIST);
    for (const address of list ? await list.json() : []) needed.add(address);
  }
  const files = await caches.open(FILES);
  for (const request of await files.keys()) {
    const { pathname, search } = new URL(request.url);
    if (!needed.has(pathname + search)) await files.delete(request);
  }
  await self.clients.claim();
}

async function file(request) {
  return (await (await caches.open(FILES)).match(request, { ignoreVary: true })) ?? fetch(request);
}

/** The server's page while it answers, so a new version starts at once; else the kept one. */
async function page(request) {
  let timer;
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('The server is slow')), PAGE_WAIT_MS);
  });
  try {
    const response = await Promise.race([fetch(request), late]);
    // A redirect arrives unfollowed and not `ok`; the browser follows it.
    if (response.ok || response.type === 'opaqueredirect') return response;
  } catch {
    // No connection, or not in time.
  } finally {
    clearTimeout(timer);
  }
  return (await (await caches.open(NAME)).match('/')) ?? Response.error();
}

self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => event.waitUntil(activate()));
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== 'GET' || origin !== self.location.origin || pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') {
    if (pathname === '/') event.respondWith(page(request));
    return;
  }
  event.respondWith(file(request));
});

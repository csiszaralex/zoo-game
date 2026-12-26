// Interleaved A/B frame-rate measurement of two production builds.
//
// Usage (both builds served first, e.g. `pnpm exec vite preview --outDir <dist> --port <port> --strictPort`):
//   pnpm exec tsx tools/fpsAb.ts --a <urlA> --dist-a <distA> --b <urlB> --dist-b <distB> --save <save.json>
//     [--rounds 2] [--runs 3] [--seconds 10] [--settle 10] [--width 1707] [--height 842] [--dpr 1.5]
//     [--quality-a high] [--quality-b high] [--shots <dir>] [--chrome "C:/Program Files/Google/Chrome/Application/chrome.exe"]
//
// It starts its own Chrome (a temporary profile, so the player's browser and saves are untouched) and sets the page
// to `width` x `height` CSS pixels at `dpr` by emulation. The display's refresh rate caps the frame rate, and a
// reading at the cap cannot show a difference between the builds, so choose a size at which both stay below it (the
// game draws at most at DPR 2, Scene's Canvas). Running Chrome with vsync and its frame-rate limit off does not work
// instead: requestAnimationFrame then no longer waits for the GPU and measures the main thread only.
// Per round it loads build A, then build B: the save is copied next to each build with a small same-origin page that
// writes it into IndexedDB (keyval-store / keyval, key zoo-save), sets the quality level (src/render/quality.ts; the same
// build may be measured at two levels) and then opens the game. After `settle` seconds it
// counts requestAnimationFrame frames over `runs` x `seconds`, giving fps (frames / elapsed) and p95 (95th percentile
// frame time, ms); with `shots` it also saves a screenshot per build and round to check what was drawn. Nothing else
// should run on the machine meanwhile, and the window must stay uncovered.

import { spawn } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { parseArgs } from 'node:util';

const { values: opt } = parseArgs({
  options: {
    a: { type: 'string' },
    b: { type: 'string' },
    'dist-a': { type: 'string' },
    'dist-b': { type: 'string' },
    save: { type: 'string' },
    rounds: { type: 'string', default: '2' },
    runs: { type: 'string', default: '3' },
    seconds: { type: 'string', default: '10' },
    settle: { type: 'string', default: '10' },
    width: { type: 'string', default: '1707' },
    height: { type: 'string', default: '842' },
    dpr: { type: 'string', default: '1.5' },
    shots: { type: 'string' },
    'quality-a': { type: 'string', default: 'high' },
    'quality-b': { type: 'string', default: 'high' },
    chrome: { type: 'string', default: 'C:/Program Files/Google/Chrome/Application/chrome.exe' },
    port: { type: 'string', default: '9333' },
  },
});

for (const k of ['a', 'b', 'dist-a', 'dist-b', 'save'] as const) {
  if (!opt[k]) throw new Error(`--${k} is required`);
}

const INJECT_PAGE = 'fps-ab-inject.html';
const SAVE_FILE = 'fps-ab-save.json';

/**
 * The same-origin page that puts the save into the game's IndexedDB store and then opens the game. The game keeps the
 * save as a JSON string (saveGame, src/save/storage.ts), so the file's text goes in as it is.
 */
const injectHtml = `<!doctype html><meta charset="utf-8"><script>
(async () => {
  localStorage.setItem('zoo-quality', JSON.stringify({ choice: location.hash.slice(1) }));
  const save = await (await fetch('${SAVE_FILE}', { cache: 'no-store' })).text();
  await new Promise((ok, fail) => {
    const req = indexedDB.open('keyval-store');
    req.onupgradeneeded = () => req.result.createObjectStore('keyval');
    req.onerror = () => fail(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction('keyval', 'readwrite');
      tx.objectStore('keyval').put(save, 'zoo-save');
      tx.oncomplete = () => { req.result.close(); ok(); };
      tx.onerror = () => fail(tx.error);
    };
  });
  location.replace('./');
})();
</script>`;

for (const dist of [opt['dist-a']!, opt['dist-b']!]) {
  copyFileSync(opt.save!, join(dist, SAVE_FILE));
  writeFileSync(join(dist, INJECT_PAGE), injectHtml);
}

// A server of another folder, or one that did not start, would otherwise be measured as an error page at the full frame rate.
for (const [url, dist] of [[opt.a!, opt['dist-a']!], [opt.b!, opt['dist-b']!]] as const) {
  const served = await (await fetch(url)).text();
  if (served !== readFileSync(join(dist, 'index.html'), 'utf8')) throw new Error(`${url} does not serve ${dist}`);
}

const width = Number(opt.width);
const height = Number(opt.height);
const dpr = Number(opt.dpr);
const profile = mkdtempSync(join(tmpdir(), 'fps-ab-'));
const chrome = spawn(
  opt.chrome!,
  [
    `--remote-debugging-port=${opt.port}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    `--window-size=${width + 40},${height + 160}`,
    '--window-position=0,0',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Send = (method: string, params?: object, timeoutMs?: number) => Promise<any>;

/** A minimal Chrome DevTools Protocol client over the page's WebSocket; every call fails after `timeoutMs`. */
async function connect(): Promise<Send> {
  let targets: { type: string; webSocketDebuggerUrl: string }[] = [];
  for (let i = 0; i < 50 && targets.length === 0; i++) {
    await sleep(200);
    try {
      targets = (await (await fetch(`http://127.0.0.1:${opt.port}/json`)).json()).filter((t: { type: string }) => t.type === 'page');
    } catch {
      // Chrome is still starting.
    }
  }
  if (targets.length === 0) throw new Error('Chrome did not open a debuggable page');
  const ws = new WebSocket(targets[0]!.webSocketDebuggerUrl);
  await new Promise((ok, fail) => {
    ws.onopen = ok;
    ws.onerror = fail;
  });
  let id = 0;
  const pending = new Map<number, (msg: any) => void>();
  ws.onmessage = (e) => {
    const msg = JSON.parse(String(e.data));
    pending.get(msg.id)?.(msg);
    pending.delete(msg.id);
  };
  return (method, params = {}, timeoutMs = 30_000) =>
    new Promise((ok, fail) => {
      const n = ++id;
      const timer = setTimeout(() => fail(new Error(`${method}: no answer in ${timeoutMs} ms`)), timeoutMs);
      pending.set(n, (msg) => {
        clearTimeout(timer);
        if (msg.error) fail(new Error(`${method}: ${msg.error.message}`));
        else ok(msg.result);
      });
      ws.send(JSON.stringify({ id: n, method, params }));
    });
}

/** Counts animation frames for `seconds` in the page; returns fps and the 95th percentile frame time. */
const measureJs = (seconds: number) => `new Promise((done) => {
  const times = [];
  let last = performance.now();
  const start = last;
  const tick = (t) => {
    times.push(t - last);
    last = t;
    if (t - start < ${seconds * 1000}) requestAnimationFrame(tick);
    else {
      times.sort((x, y) => x - y);
      done({ fps: times.length / ((t - start) / 1000), p95: times[Math.floor(times.length * 0.95)],
             w: innerWidth, h: innerHeight, dpr: devicePixelRatio, visible: document.visibilityState });
    }
  };
  requestAnimationFrame(tick);
})`;

/** Closes the browser through the protocol: on Windows killing the launcher process leaves Chrome running. */
async function closeBrowser(): Promise<void> {
  try {
    const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${opt.port}/json/version`)).json();
    const ws = new WebSocket(webSocketDebuggerUrl);
    await new Promise((ok) => {
      ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: 'Browser.close' }));
      ws.onclose = ok;
      ws.onerror = ok;
      setTimeout(ok, 3000);
    });
  } catch {
    // Already closed.
  }
}

try {
  const send = await connect();
  await send('Page.enable');
  await send('Page.bringToFront');
  // The canvas size and pixel ratio are set here rather than by window flags, which Chrome on Windows overrides with
  // the system's display scaling. The override holds for every page this tab opens.
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: false });
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  const results: Record<'A' | 'B', { fps: number; p95: number }[]> = { A: [], B: [] };
  for (let round = 1; round <= Number(opt.rounds); round++) {
    for (const [label, url, quality] of [['A', opt.a!, opt['quality-a']!], ['B', opt.b!, opt['quality-b']!]] as const) {
      console.log(`round ${round} ${label}: loading ${url} (${quality})`);
      await send('Page.navigate', { url: new URL(`${INJECT_PAGE}#${quality}`, url.endsWith('/') ? url : `${url}/`).href });
      await sleep(Number(opt.settle) * 1000);
      const runs: string[] = [];
      for (let r = 0; r < Number(opt.runs); r++) {
        const seconds = Number(opt.seconds);
        const { result } = await send(
          'Runtime.evaluate',
          { expression: measureJs(seconds), awaitPromise: true, returnByValue: true },
          (seconds + 20) * 1000,
        );
        const v = result.value;
        results[label].push({ fps: v.fps, p95: v.p95 });
        runs.push(`${v.fps.toFixed(1)} fps, p95 ${v.p95.toFixed(1)} ms`);
        if (r === 0) console.log(`  view ${v.w}x${v.h} DPR ${v.dpr}, ${v.visible}`);
      }
      if (opt.shots) {
        const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 70 });
        writeFileSync(join(opt.shots, `round${round}-${label}.jpg`), Buffer.from(data, 'base64'));
      }
      console.log(`round ${round} ${label} (${basename(url)}): ${runs.join(' | ')}`);
    }
  }
  for (const label of ['A', 'B'] as const) {
    const r = results[label];
    const mean = (k: 'fps' | 'p95') => r.reduce((s, x) => s + x[k], 0) / r.length;
    console.log(`${label}: mean ${mean('fps').toFixed(1)} fps, mean p95 ${mean('p95').toFixed(1)} ms over ${r.length} runs`);
  }
  const a = results.A.reduce((s, x) => s + x.fps, 0) / results.A.length;
  const b = results.B.reduce((s, x) => s + x.fps, 0) / results.B.length;
  console.log(`B vs A: ${(((b - a) / a) * 100).toFixed(1)} %`);
} finally {
  await closeBrowser();
  chrome.kill();
  await sleep(1000);
  rmSync(profile, { recursive: true, force: true });
}

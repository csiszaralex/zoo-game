/** What the loading screen waits for (LoadingScreen). */
export interface LoadingSignals {
  /** The save is loaded (App's boot). */
  booted: boolean;
  /** The scene has drawn its first frame (Scene's onFirstFrame). */
  firstFrame: boolean;
  /** A model or texture file is loading (drei useProgress: three.js's default loading manager). */
  modelsActive: boolean;
  /** Images on the page (the interface's icons) not yet loaded. */
  imagesPending: number;
}

/**
 * How long everything must stay idle before the loading screen goes, in ms: models load as the scene first draws them
 * (nothing is preloaded), so one finishing can be followed by the next one starting.
 */
export const LOADING_QUIET_MS = 400;

/** The loading screen goes after this long from when it came up (ms) even if something still loads, so it never sticks. */
export const LOADING_MAX_MS = 20_000;

/** Whether anything the loading screen waits for is still missing. */
export const loadingBusy = (s: LoadingSignals): boolean =>
  !s.booted || !s.firstFrame || s.modelsActive || s.imagesPending > 0;

/** Whether the loading screen may go at `now` (ms since it came up), with everything idle since `idleSince` (ms). */
export const loadingDone = (now: number, idleSince: number): boolean =>
  now >= LOADING_MAX_MS || now - idleSince >= LOADING_QUIET_MS;

/** How far ahead the bar is sent, in ms: it goes on moving by itself while the starting game keeps the page busy for less than this. */
export const BAR_AHEAD_MS = 700;
/** How long loading takes when this browser has not measured it yet, in ms. */
export const LOADING_GUESS_MS = 3500;
/** The bar never promises the end sooner than this share of the time already passed, so it slows down instead of stopping. */
const SLOWEST = 0.25;
/** The furthest the bar goes while something still loads. */
const ALMOST = 0.97;

export interface BarSignals {
  /** Since the page opened, in ms. */
  now: number;
  /** How long loading took the last time, in ms. */
  expected: number;
  /** The share of the files asked for so far that arrived, from 0 to 1; null until the scene has asked for them. */
  files: number | null;
}

/**
 * How fast the loading bar should go (share of the bar per ms), standing at `shown` (0..1): so that it arrives when loading ends.
 * The number of the files alone would not do, for the game keeps asking for more: the bar followed it once, jumped to the end,
 * fell back and then stood. The time it took last time is nearly right, and the files correct it on a slower connection.
 */
export function barSpeed(shown: number, { now, expected, files }: BarSignals): number {
  const byFiles = files ? now / files : 0;
  const left = Math.max(expected - now, byFiles - now, now * SLOWEST, 1);
  return Math.max(0, ALMOST - shown) / left;
}

export function parseLoadingTime(raw: unknown): { ms: number } {
  const ms = typeof raw === 'object' && raw !== null && 'ms' in raw ? raw.ms : null;
  return { ms: typeof ms === 'number' && ms > 0 && ms <= LOADING_MAX_MS ? ms : LOADING_GUESS_MS };
}

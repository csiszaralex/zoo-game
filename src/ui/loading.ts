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

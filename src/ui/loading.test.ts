import { describe, expect, it } from 'vitest';
import {
  LOADING_GUESS_MS,
  LOADING_MAX_MS,
  LOADING_QUIET_MS,
  barSpeed,
  loadingBusy,
  loadingDone,
  parseLoadingTime,
  type LoadingSignals,
} from './loading';

const ready: LoadingSignals = { booted: true, firstFrame: true, modelsActive: false, imagesPending: 0 };

describe('loadingBusy', () => {
  it('is idle once the save is booted, a frame is drawn and nothing loads', () => {
    expect(loadingBusy(ready)).toBe(false);
  });

  it('is busy while any part is missing', () => {
    expect(loadingBusy({ ...ready, booted: false })).toBe(true);
    expect(loadingBusy({ ...ready, firstFrame: false })).toBe(true);
    expect(loadingBusy({ ...ready, modelsActive: true })).toBe(true);
    expect(loadingBusy({ ...ready, imagesPending: 1 })).toBe(true);
  });
});

describe('loadingDone', () => {
  it('waits until everything has been idle for the quiet time, so a model that starts right after another still counts', () => {
    expect(loadingDone(1000, 1000 - LOADING_QUIET_MS + 1)).toBe(false);
    expect(loadingDone(1000, 1000 - LOADING_QUIET_MS)).toBe(true);
  });

  it('never stays past the time limit, even while something still loads', () => {
    expect(loadingDone(LOADING_MAX_MS - 1, LOADING_MAX_MS - 1)).toBe(false);
    expect(loadingDone(LOADING_MAX_MS, LOADING_MAX_MS)).toBe(true);
  });
});

describe('barSpeed', () => {
  /** Where the bar stands at each tenth of a load of `ms`, while the files arrive as `files` says. */
  function places(ms: number, expected: number, files: (now: number) => number | null): number[] {
    const at: number[] = [];
    let shown = 0;
    for (let now = 0; now < ms; now += 100) {
      shown += barSpeed(shown, { now, expected, files: files(now) }) * 100;
      if ((now + 100) % (ms / 10) === 0) at.push(shown);
    }
    return at;
  }

  it('goes evenly when loading takes as long as the last time, whatever the number of the files says', () => {
    // The files of a real load: all of them at once, then most of them quickly, and the last few slowly.
    const at = places(4000, 4000, (now) => (now < 1000 ? null : Math.min(1, 0.6 + (now - 1000) / 7500)));
    const steps = at.map((p, i) => p - (at[i - 1] ?? 0));
    expect(Math.max(...steps)).toBeLessThan(0.15);
    expect(Math.min(...steps)).toBeGreaterThan(0.03);
    expect(at.at(-1)).toBeGreaterThan(0.85);
  });

  it('keeps moving, never back and never to the end, when loading takes three times as long', () => {
    const at = places(12_000, 4000, (now) => now / 12_000);
    at.forEach((p, i) => expect(p).toBeGreaterThan(at[i - 1] ?? 0));
    expect(at[4]).toBeLessThan(0.8);
    expect(at.at(-1)).toBeLessThan(1);
  });
});

it('parseLoadingTime keeps a sensible time only', () => {
  expect(parseLoadingTime({ ms: 1800 })).toEqual({ ms: 1800 });
  for (const wrong of [null, 'x', {}, { ms: '9' }, { ms: 0 }, { ms: LOADING_MAX_MS + 1 }]) expect(parseLoadingTime(wrong)).toEqual({ ms: LOADING_GUESS_MS });
});

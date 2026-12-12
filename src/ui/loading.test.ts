import { describe, expect, it } from 'vitest';
import { LOADING_MAX_MS, LOADING_QUIET_MS, loadingBusy, loadingDone, type LoadingSignals } from './loading';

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

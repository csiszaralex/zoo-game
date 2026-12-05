import { describe, expect, it } from 'vitest';
import { CARE_TYPES } from '../data';
import { FX_S, HOP_PEAK, HOP_S, fxProgress, hopHeight, reactionFor, seedSeen, startFx, type FxState } from './reactions';

describe('reactionFor', () => {
  it('maps feed and water to eat, cuddle to hop and groom to sparkle', () => {
    expect(reactionFor('feed')).toBe('eat');
    expect(reactionFor('water')).toBe('eat');
    expect(reactionFor('cuddle')).toBe('hop');
    expect(reactionFor('groom')).toBe('sparkle');
  });
});

describe('hopHeight', () => {
  it('is 0 at the start and the end, peaks halfway and is never negative', () => {
    expect(hopHeight(0)).toBe(0);
    expect(hopHeight(HOP_S)).toBe(0);
    expect(hopHeight(HOP_S / 2)).toBeCloseTo(HOP_PEAK);
    for (let t = -1; t <= 2; t += 0.01) {
      expect(hopHeight(t)).toBeGreaterThanOrEqual(0);
      expect(hopHeight(t)).toBeLessThanOrEqual(HOP_PEAK + 1e-9);
    }
  });
});

describe('startFx', () => {
  it('ten cuddles in a row leave one running effect that restarted at the last one', () => {
    let fx: FxState | null = null;
    for (let i = 0; i < 10; i++) fx = startFx(fx, 'cuddle', i * 0.05);
    expect(fx).toEqual({ kind: 'hop', startedAt: 0.45 });
  });

  it('a groom replaces a running cuddle effect, and eating leaves the effect alone', () => {
    const cuddle = startFx(null, 'cuddle', 1);
    const groom = startFx(cuddle, 'groom', 1.2);
    expect(groom).toEqual({ kind: 'sparkle', startedAt: 1.2 });
    expect(startFx(groom, 'feed', 1.3)).toBe(groom);
    expect(startFx(null, 'water', 1.3)).toBeNull();
  });

  it('gives each care type its effect from nothing: a hop for cuddle, sparkles for groom, none for feed and water', () => {
    const fromNothing = Object.fromEntries(CARE_TYPES.map((care) => [care, startFx(null, care, 2)]));
    expect(fromNothing).toEqual({
      feed: null,
      water: null,
      groom: { kind: 'sparkle', startedAt: 2 },
      cuddle: { kind: 'hop', startedAt: 2 },
    });
  });
});

describe('fxProgress', () => {
  it('runs from 0 to 1 over FX_S and is null before, after and without an effect', () => {
    const fx: FxState = { kind: 'hop', startedAt: 2 };
    expect(fxProgress(null, 2)).toBeNull();
    expect(fxProgress(fx, 1.9)).toBeNull();
    expect(fxProgress(fx, 2)).toBe(0);
    expect(fxProgress(fx, 2 + FX_S / 2)).toBeCloseTo(0.5);
    expect(fxProgress(fx, 2 + FX_S)).toBeNull();
  });
});

describe('seedSeen', () => {
  it('starts from the current counts in CARE_TYPES order, so existing events are not replayed', () => {
    const counts = { feed: 3, water: 0, groom: 5, cuddle: 7 };
    expect(seedSeen(counts)).toEqual(CARE_TYPES.map((c) => counts[c]));
  });

  it('starts from zeros for a habitat without counters yet', () => {
    expect(seedSeen(undefined)).toEqual([0, 0, 0, 0]);
  });
});

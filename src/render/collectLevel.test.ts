import { describe, expect, it } from 'vitest';
import { BASE_RULES, HOUR_MS, mainBuildingCapMs } from '../data';
import { createNewGame } from '../game';
import { testPath } from '../game/testAnimal';
import { coinMarkers } from './CoinMarkers';
import { collectLevel, mainFill, shopCollectLevel, shopFill } from './collectLevel';

describe('collectLevel', () => {
  it('nothing under 20 %, a small coin up to 60 %, a big one up to full, a pulsing one when full; never without coins', () => {
    expect([0.19, 0.2, 0.59, 0.6, 0.99, 1].map((f) => collectLevel(f, 10))).toEqual(['none', 'small', 'small', 'large', 'large', 'full']);
    expect(collectLevel(1, 0)).toBe('none');
  });
});

describe('shopCollectLevel', () => {
  it('a small coin from the first coins on, the usual ones from 20 %; never without coins', () => {
    expect([0.01, 0.2, 0.6, 1].map((f) => shopCollectLevel(f, 10))).toEqual(['small', 'small', 'large', 'full']);
    expect(shopCollectLevel(0.01, 0)).toBe('none');
  });
});

describe('fill', () => {
  it('a shop fills over the 12 hour accrual cap', () => {
    const shop = { id: 1, kind: 'shop' as const, x: 0, y: 0, defId: 'toyBooth', lastCollectedAt: 0 };
    expect(shopFill(shop, 6 * HOUR_MS, BASE_RULES)).toBeCloseTo(0.5);
    expect(shopFill(shop, 13 * HOUR_MS, BASE_RULES)).toBe(1);
  });

  it('the main building fills over its level cap', () => {
    const state = { ...createNewGame(0, 'p1', 1), level: 5 };
    expect(mainFill(state, mainBuildingCapMs(5) / 2)).toBeCloseTo(0.5);
    expect(mainFill(state, 2 * mainBuildingCapMs(5))).toBe(1);
  });
});

describe('coinMarkers', () => {
  it('a shop no path connects earns nothing, so it gets no coin; a connected one that waited 8 hours (two thirds of its cap) gets a big one', () => {
    const shop = (id: number, x: number) => ({ id, kind: 'shop' as const, x, y: 13, defId: 'toyBooth', lastCollectedAt: 0 });
    const state = {
      ...createNewGame(0, 'p1', 1),
      objects: [testPath(1, 7, 13), shop(2, 8), shop(3, 2)],
      mainBuilding: { lastCollectedAt: 8 * HOUR_MS, since: 8 * HOUR_MS, settledAt: 8 * HOUR_MS, banked: 0 },
    };
    const markers = coinMarkers(state, 8 * HOUR_MS);
    expect(markers.map((m) => [m.key, m.level])).toEqual([['2', 'large']]);
  });
});

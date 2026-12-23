import { describe, expect, it } from 'vitest';
import { FIRST_STEPS, MINUTE_MS, type FirstStep } from '../data';
import { createNewGame, type GameState } from '../game';
import { testAnimal, testHabitat } from '../game/testAnimal';
import { t } from '../i18n/t';
import { firstStepText, pointsOf } from './firstSteps';

const T0 = 1_000_000_000;
/** A game whose next first step is `step`. */
const before = (step: FirstStep, over: Partial<GameState> = {}): GameState => ({
  ...createNewGame(T0, 'p1', 1),
  firstSteps: FIRST_STEPS.slice(0, FIRST_STEPS.indexOf(step)),
  ...over,
});
const pair = [testAnimal(1, 'zebra', 'm'), testAnimal(2, 'zebra', 'f')];

describe('pointsOf', () => {
  it('points only at what is still missing', () => {
    expect(pointsOf(before('pair', { objects: [testHabitat(1, [pair[0]!])] }))).toEqual(['sex:f']);
    const stock = { ...createNewGame(T0, 'p1', 1).stock, grass: 10 };
    expect(pointsOf(before('stock', { stock }))).toEqual(['stock:water']);
  });

  it('points at the shop only once its level is reached', () => {
    expect(pointsOf(before('shop'))).toEqual([]);
    expect(pointsOf(before('shop', { level: 2 }))).toContain('card:feedingStation');
  });

  it('points at nothing while the pairing runs, and without a list', () => {
    const running = testHabitat(1, pair, { pairing: { maleId: 1, femaleId: 2, endsAt: T0 + MINUTE_MS } });
    expect(pointsOf(before('cub', { objects: [running] }))).toEqual([]);
    expect(pointsOf(before('cub', { objects: [testHabitat(1, pair)] }))).toEqual(['animal', 'partner']);
    expect(pointsOf(before('habitat', { firstSteps: null }))).toEqual([]);
  });
});

describe('firstStepText', () => {
  it('numbers the steps, and says what a locked shop or a running pairing waits for', () => {
    expect(FIRST_STEPS.map((s) => firstStepText(before(s, { level: 2 }), T0)?.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(firstStepText(before('shop'), T0)?.hint).toBe(t('firstStep.shopLocked', { level: 2 }));
    const running = testHabitat(1, pair, { pairing: { maleId: 1, femaleId: 2, endsAt: T0 + 5 * MINUTE_MS } });
    expect(firstStepText(before('cub', { objects: [running] }), T0)?.hint).toContain('5');
    expect(firstStepText(before('habitat', { firstSteps: null }), T0)).toBeNull();
  });
});

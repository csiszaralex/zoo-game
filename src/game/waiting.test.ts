import { describe, expect, it } from 'vitest';
import { getShop, getSpecies, MINUTE_MS } from '../data';
import { applyCommand, type Command } from './commands';
import { fullMeters } from './meters';
import { createNewGame } from './newGame';
import { testAnimal, testHabitat, testPath } from './testAnimal';
import type { GameState, PlacedObject, ShopObj } from './types';
import { waitMs } from './waiting';

const T0 = 1_000_000;
const zoo = (objects: PlacedObject[]): GameState => ({ ...createNewGame(T0, 'p1', 1), objects, nextId: 100 });
const shop = (x: number): ShopObj => ({ id: 20, kind: 'shop', x, y: 13, defId: 'feedingStation', lastCollectedAt: T0 });
const zebras = [testAnimal(2, 'zebra', 'f'), testAnimal(3, 'zebra', 'm')];
const path = testPath(10, 7, 13);

/** The command is refused until the wait is over and works right after it (1 ms covers the rounding of the meters). */
function expectWait(s: GameState, cmd: Command, now: number): number {
  const wait = waitMs(s, cmd, now);
  if (wait === null) throw new Error('no wait');
  expect(applyCommand(s, cmd, now + wait - 2).ok).toBe(false);
  expect(applyCommand(s, cmd, now + wait + 1).ok).toBe(true);
  return wait;
}

describe('waitMs', () => {
  it('a shop: until its running cycle ends', () => {
    const period = getShop('feedingStation').periodMs;
    expect(expectWait(zoo([path, shop(8)]), { type: 'collect', target: 20 }, T0 + MINUTE_MS)).toBe(period - MINUTE_MS);
  });

  it('a shop off the path earns nothing, however long it waits', () => {
    expect(waitMs(zoo([path, shop(2)]), { type: 'collect', target: 20 }, T0)).toBeNull();
  });

  it('the main building: until the first whole coin, or never without visitors', () => {
    const habitat = testHabitat(1, zebras, { x: 7, y: 11, meters: fullMeters(T0) });
    expect(expectWait(zoo([habitat, path]), { type: 'collect', target: 'main' }, T0)).toBeGreaterThan(0);
    expect(waitMs(zoo([]), { type: 'collect', target: 'main' }, T0)).toBeNull();
  });

  it('a care: until the meter is a tenth empty; never in an empty habitat', () => {
    const s = zoo([testHabitat(1, zebras, { meters: fullMeters(T0) })]);
    const wait = expectWait(s, { type: 'care', habitatId: 1, care: 'cuddle' }, T0);
    expect(wait).toBeCloseTo(getSpecies('zebra').drainMs.cuddle / 10);
    expect(waitMs(zoo([testHabitat(1, [])]), { type: 'care', habitatId: 1, care: 'cuddle' }, T0)).toBeNull();
  });

  it('other commands have no wait', () => {
    expect(waitMs(zoo([]), { type: 'skipFirstSteps' }, T0)).toBeNull();
  });
});

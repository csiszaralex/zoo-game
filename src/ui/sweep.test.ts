import { describe, expect, it } from 'vitest';
import { BIN_ID, getSpecies } from '../data';
import { createNewGame, type GameState, type PlacedObject } from '../game';
import { testAnimal, testHabitat, testPath } from '../game/testAnimal';
import { objectsAt } from '../render/highlight';
import { SWEEP_TOOLS, sweepStep } from './sweep';

const NOW = 10 * getSpecies('zebra').drainMs.feed;
const zebras = [testAnimal(1, 'zebra', 'm'), testAnimal(2, 'zebra', 'f')];
const zoo = (objects: PlacedObject[], over: Partial<GameState> = {}): GameState => ({ ...createNewGame(0, 'test', 1), objects, ...over });

describe('sweepStep', () => {
  const stock = { ...createNewGame(0, 'test', 1).stock, grass: 100, water: 0 };
  const state = zoo([testHabitat(1, zebras), testHabitat(2)], { stock });

  it('cares for a habitat that needs it, and passes over an empty one, a full one and anything else', () => {
    expect(sweepStep(state, 'feed', 1, NOW)).toEqual({ cmd: { type: 'care', habitatId: 1, care: 'feed' } });
    expect(sweepStep(state, 'feed', 2, NOW)).toBeNull();
    expect(sweepStep(state, 'feed', 1, 0)).toBeNull();
    expect(sweepStep(state, 'feed', 'main', NOW)).toBeNull();
  });

  it('names the stock item it lacks instead of buying it', () => {
    expect(sweepStep(state, 'water', 1, NOW)).toEqual({ short: 'water' });
    expect(sweepStep(state, 'cuddle', 1, NOW)).toEqual({ cmd: { type: 'care', habitatId: 1, care: 'cuddle' } });
  });

  it('tidy cleans a littered path under a bench and empties a bin, and leaves the habitats alone', () => {
    const tidy = zoo([
      { ...testPath(3, 5, 5), trash: 2 },
      { id: 4, kind: 'decor', x: 5, y: 5, defId: 'bench', fill: 0 },
      { id: 5, kind: 'decor', x: 6, y: 5, defId: BIN_ID, fill: 1 },
      testHabitat(1, zebras),
    ]);
    const at = (x: number) => objectsAt(tidy, { x, y: 5 }).map((o) => sweepStep(tidy, 'tidy', o, NOW));
    expect(at(5)).toEqual([null, { cmd: { type: 'cleanTrash', pathId: 3 } }]);
    expect(at(6)).toEqual([{ cmd: { type: 'emptyBin', binId: 5 } }]);
    expect(sweepStep(tidy, 'tidy', 1, NOW)).toBeNull();
  });

  it('tidy skips a shop that is off the path or has nothing yet, without an error', () => {
    const shop: PlacedObject = { id: 6, kind: 'shop', x: 8, y: 13, defId: 'feedingStation', lastCollectedAt: 0 };
    expect(sweepStep(zoo([shop]), 'tidy', 6, NOW)).toBeNull();
    const connected = zoo([shop, testPath(7, 7, 13)]);
    expect(sweepStep(connected, 'tidy', 6, NOW)).toEqual({ cmd: { type: 'collect', target: 6 } });
    expect(sweepStep(connected, 'tidy', 6, 1)).toBeNull();
  });

  it('has a tool for each key from 1 to 5', () => expect(SWEEP_TOOLS).toEqual(['feed', 'water', 'groom', 'cuddle', 'tidy']));
});

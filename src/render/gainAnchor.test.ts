import { describe, expect, it } from 'vitest';
import { createNewGame, type GameState, type ShopObj } from '../game';
import { testHabitat, testPath } from '../game/testAnimal';
import { FLAT_GAIN_HEIGHT, GAIN_CLEARANCE, gainAnchor } from './gainAnchor';
import { MAIN_BUILDING_PROP, SHOP_PROPS } from './objectProps';
import { propHeight } from './props';
import { MAIN_BUILDING_TILES, tileCenter, tilesCenter } from './tiles';

const shop: ShopObj = { id: 2, kind: 'shop', x: 4, y: 5, defId: 'feedingStation', lastCollectedAt: 0 };
const state: GameState = { ...createNewGame(0, 'p1', 1), objects: [testHabitat(1), shop, testPath(3, 7, 13)], nextId: 4 };

describe('gainAnchor', () => {
  it('puts collected coins over the main building and over the shop', () => {
    const [mx, , mz] = tilesCenter(MAIN_BUILDING_TILES);
    expect(gainAnchor(state, { type: 'collected', target: 'main', coins: 300 })).toEqual({
      pos: [mx, propHeight(MAIN_BUILDING_PROP) + GAIN_CLEARANCE, mz],
      kind: 'coins',
      amount: 300,
    });
    const [sx, , sz] = tileCenter(4, 5);
    expect(gainAnchor(state, { type: 'collected', target: 2, coins: 50 })).toEqual({
      pos: [sx, propHeight(SHOP_PROPS.feedingStation) + GAIN_CLEARANCE, sz],
      kind: 'coins',
      amount: 50,
    });
  });

  it('puts care XP over the habitat and cleaning XP over the path, at a flat height', () => {
    const care = gainAnchor(state, { type: 'xpGained', amount: 5, habitatId: 1, care: 'feed' });
    expect(care).toMatchObject({ kind: 'xp', amount: 5 });
    expect(care?.pos[1]).toBe(FLAT_GAIN_HEIGHT + GAIN_CLEARANCE);
    const [px, , pz] = tileCenter(7, 13);
    expect(gainAnchor(state, { type: 'cleaned', id: 3, xp: 2 })).toEqual({ pos: [px, FLAT_GAIN_HEIGHT + GAIN_CLEARANCE, pz], kind: 'xp', amount: 2 });
  });

  it('is null for an event with no gain or for an object that is gone', () => {
    expect(gainAnchor(state, { type: 'sold', coins: 20, sale: { kind: 'object', object: testPath(9, 0, 0), coins: 20, shopTiles: 0 } })).toBeNull();
    expect(gainAnchor(state, { type: 'collected', target: 99, coins: 50 })).toBeNull();
  });
});

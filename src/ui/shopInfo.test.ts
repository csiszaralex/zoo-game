import { describe, expect, it } from 'vitest';
import { HOUR_MS, MINUTE_MS, SHOP_ACCRUAL_CAP_MS, getShop } from '../data';
import { createNewGame, type GameState, type ShopObj } from '../game';
import { testPath } from '../game/testAnimal';
import { shopInfo } from './shopInfo';

const shop: ShopObj = { id: 6, kind: 'shop', x: 8, y: 13, defId: 'feedingStation', lastCollectedAt: 0 };
const { earn, periodMs } = getShop(shop.defId);
const zoo = (connected: boolean): GameState => ({ ...createNewGame(0, 'p1', 1), objects: connected ? [shop, testPath(7, 7, 13)] : [shop] });

describe('shopInfo', () => {
  it('tells the income an hour and when the next portion and the full shop come', () => {
    expect(shopInfo(zoo(true), shop, 10 * MINUTE_MS)).toEqual({
      coinsPerHour: (earn * HOUR_MS) / periodMs,
      pending: 0,
      times: { nextMs: periodMs - 10 * MINUTE_MS, fullMs: SHOP_ACCRUAL_CAP_MS - 10 * MINUTE_MS },
    });
  });

  it('counts on to the next portion while coins already wait', () => {
    expect(shopInfo(zoo(true), shop, periodMs + MINUTE_MS)).toMatchObject({ pending: earn, times: { nextMs: periodMs - MINUTE_MS } });
  });

  it('a full shop has no next portion', () => {
    expect(shopInfo(zoo(true), shop, SHOP_ACCRUAL_CAP_MS)).toMatchObject({ times: { nextMs: null, fullMs: 0 } });
  });

  it('a shop off the paths has nothing to wait for', () => {
    expect(shopInfo(zoo(false), shop, 5 * periodMs)).toMatchObject({ pending: 0, times: null });
  });
});

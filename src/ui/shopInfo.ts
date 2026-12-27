import { HOUR_MS, getShop } from '../data';
import { connectedObjectIds, parkRules, pendingShop, shopCapMs, type GameState, type ShopObj } from '../game';

/** What the shop panel tells about a shop (ShopPanel). */
export interface ShopInfo {
  coinsPerHour: number;
  /** Coins to collect now. */
  pending: number;
  /** When it earns the next coins and when it is full, in ms from now; null while it is off the paths. A full shop earns nothing: `nextMs` is null. */
  times: { nextMs: number | null; fullMs: number } | null;
}

export function shopInfo(state: GameState, shop: ShopObj, at: number): ShopInfo {
  const { earn, periodMs } = getShop(shop.defId);
  const rules = parkRules(state);
  const connected = connectedObjectIds(state).has(shop.id);
  const elapsed = Math.max(0, at - shop.lastCollectedAt);
  const fullMs = Math.max(0, shopCapMs(shop.defId, rules) - elapsed);
  return {
    coinsPerHour: (earn * HOUR_MS) / periodMs,
    pending: pendingShop(shop, connected, at, rules),
    times: connected ? { nextMs: fullMs > 0 ? periodMs - (elapsed % periodMs) : null, fullMs } : null,
  };
}

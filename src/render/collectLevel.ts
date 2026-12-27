import type { ParkRules } from '../data';
import { mainCapMs, shopCapMs, type GameState, type ShopObj } from '../game';

/** How full a coin store is before the coin marker shows (Alex: from 20 % a small coin, from 60 % a big one); a shop's small one comes sooner (shopCollectLevel). */
const SMALL_FROM = 0.2;
const LARGE_FROM = 0.6;

/** The coin marker over a building: by how full its store is (0..1), and only when there are coins to collect. */
export type CollectLevel = 'none' | 'small' | 'large' | 'full';

export function collectLevel(fill: number, pending: number): CollectLevel {
  if (pending <= 0 || fill < SMALL_FROM) return 'none';
  if (fill < LARGE_FROM) return 'small';
  return fill < 1 ? 'large' : 'full';
}

/** The coin marker over a shop: a small coin from its first finished cycle on, then as collectLevel. */
export function shopCollectLevel(fill: number, pending: number): CollectLevel {
  return pending > 0 && fill < SMALL_FROM ? 'small' : collectLevel(fill, pending);
}

/** How full the main building's admissions are: the time since the last collection over its cap. */
export function mainFill(state: GameState, at: number): number {
  const cap = mainCapMs(state);
  return Math.min(1, Math.max(0, at - state.mainBuilding.lastCollectedAt) / cap);
}

/** How full a shop is: the time since its last collection over its cap (it stops earning there). */
export function shopFill(shop: ShopObj, at: number, rules: ParkRules): number {
  return Math.min(1, Math.max(0, at - shop.lastCollectedAt) / shopCapMs(shop.defId, rules));
}

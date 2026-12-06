import { HOUR_MS, TICKET_PRICE, VISITORS_PER_ATTRACTIVENESS, SHOP_ACCRUAL_CAP_MS, getDecoration, getHabitat, getShop, getStock, liveGenesOf, mainBuildingCapMs, getStorage, type StockItem } from '../data';
import { animalAttractiveness } from './genetics';
import { connectedObjectIds } from './grid';
import type { GameState, ShopObj } from './types';


/** Sum of connected habitats (own + animals, a cub or a variant counting more at `at`) and connected decorations; shops and paths add nothing. */
export function attractiveness(state: GameState, at: number): number {
  const connected = connectedObjectIds(state);
  let total = 0;
  for (const o of state.objects) {
    if (!connected.has(o.id)) continue;
    if (o.kind === 'habitat') {
      total += getHabitat(o.defId).attractiveness;
      for (const a of o.animals) total += animalAttractiveness(a, at, liveGenesOf(a.speciesId));
    } else if (o.kind === 'decor') {
      total += getDecoration(o.defId).attractiveness;
    }
  }
  return total;
}

export function visitorsPerHour(state: GameState, at: number): number {
  return attractiveness(state, at) * VISITORS_PER_ATTRACTIVENESS;
}

/** Admission coins waiting in the main building (integer; a backwards clock counts as 0 elapsed). */
export function pendingMainBuilding(state: GameState, now: number): number {
  const elapsed = Math.max(0, now - state.mainBuilding.lastCollectedAt);
  const accrued = Math.min(elapsed, mainBuildingCapMs(state.level));
  return Math.floor((visitorsPerHour(state, now) * TICKET_PRICE * accrued) / HOUR_MS);
}

function shopCycles(shop: ShopObj, now: number): { cycles: number; capped: boolean } {
  const elapsed = Math.max(0, now - shop.lastCollectedAt);
  const periodMs = getShop(shop.defId).periodMs;
  return {
    cycles: Math.floor(Math.min(elapsed, SHOP_ACCRUAL_CAP_MS) / periodMs),
    capped: elapsed >= SHOP_ACCRUAL_CAP_MS,
  };
}

/** Coins waiting in a shop; 0 when it is not connected to the entrance. */
export function pendingShop(shop: ShopObj, connected: boolean, now: number): number {
  if (!connected) return 0;
  return shopCycles(shop, now).cycles * getShop(shop.defId).earn;
}

/** New lastCollectedAt after collecting: the partial cycle is kept unless the cap was reached. Never moves backwards. */
export function shopCollectedAt(shop: ShopObj, now: number): number {
  const { cycles, capped } = shopCycles(shop, now);
  if (capped) return now;
  return shop.lastCollectedAt + cycles * getShop(shop.defId).periodMs;
}

/** Coins buyStock charges for `amount` units of `item`. */
export function stockCost(item: StockItem, amount: number): number {
  return getStock(item).price * amount;
}

/** The most of `item` the stock can hold: its base capacity plus what every storage building adds. */
export function stockCapacity(state: Pick<GameState, 'objects'>, item: StockItem): number {
  let total = getStock(item).baseCapacity;
  for (const o of state.objects) if (o.kind === 'storage') total += getStorage(o.defId).capacity[item] ?? 0;
  return total;
}

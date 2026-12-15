import {
  HOUR_MS,
  MINUTE_MS as MIN,
  SHOP_BASE_TILE_HOUR,
  SHOP_BIG_BONUS,
  SHOP_GROWTH_EARLY,
  SHOP_GROWTH_LATE,
  SHOP_PAYBACK_HOURS,
  resaleOf,
} from './balance';
import { ALL_SPECIES } from './species';
import type { ShopDef } from './types';

const TABLE: ReadonlyArray<Pick<ShopDef, 'id' | 'unlockLevel' | 'periodMs' | 'size'>> = [
  { id: 'feedingStation', unlockLevel: 2, periodMs: 30 * MIN, size: 1 },
  { id: 'toyBooth', unlockLevel: 4, periodMs: 45 * MIN, size: 1 },
  { id: 'friesBooth', unlockLevel: 7, periodMs: 50 * MIN, size: 1 },
  { id: 'drinkStand', unlockLevel: 9, periodMs: 65 * MIN, size: 1 },
  { id: 'restaurant', unlockLevel: 12, periodMs: 120 * MIN, size: 2 },
  { id: 'giftShop', unlockLevel: 16, periodMs: 150 * MIN, size: 2 },
  { id: 'popcornStand', unlockLevel: 19, periodMs: 80 * MIN, size: 1 },
  { id: 'cafe', unlockLevel: 22, periodMs: 180 * MIN, size: 2 },
  { id: 'iceCreamCart', unlockLevel: 25, periodMs: 95 * MIN, size: 1 },
  { id: 'bakery', unlockLevel: 28, periodMs: 195 * MIN, size: 2 },
  { id: 'balloonStand', unlockLevel: 31, periodMs: 110 * MIN, size: 1 },
  { id: 'pizzeria', unlockLevel: 34, periodMs: 210 * MIN, size: 2 },
  { id: 'cottonCandy', unlockLevel: 37, periodMs: 125 * MIN, size: 1 },
  { id: 'toyStore', unlockLevel: 40, periodMs: 225 * MIN, size: 2 },
  { id: 'photoBooth', unlockLevel: 43, periodMs: 140 * MIN, size: 1 },
  { id: 'bookshop', unlockLevel: 46, periodMs: 240 * MIN, size: 2 },
  { id: 'hotDogStand', unlockLevel: 49, periodMs: 155 * MIN, size: 1 },
  { id: 'safariShop', unlockLevel: 52, periodMs: 240 * MIN, size: 2 },
  { id: 'coffeeKiosk', unlockLevel: 55, periodMs: 170 * MIN, size: 1 },
  { id: 'iceCreamParlour', unlockLevel: 58, periodMs: 240 * MIN, size: 2 },
];

/** The highest unlock level of any species: the growth of the curve slows after it. */
const LAST_SPECIES_LEVEL = Math.max(...ALL_SPECIES.map((s) => s.unlockLevel));

/** Hourly coins per tile of a 1x1 shop that unlocks at this level: grows SHOP_GROWTH_EARLY a level up to the last species, SHOP_GROWTH_LATE after it. */
export function shopEarnPerTileHour(unlockLevel: number): number {
  const early = Math.min(unlockLevel, LAST_SPECIES_LEVEL) - 2;
  const late = Math.max(0, unlockLevel - LAST_SPECIES_LEVEL);
  return SHOP_BASE_TILE_HOUR * SHOP_GROWTH_EARLY ** early * SHOP_GROWTH_LATE ** late;
}

function shopOf(s: (typeof TABLE)[number]): ShopDef {
  const bonus = s.size === 2 ? SHOP_BIG_BONUS : 1;
  const earn = Math.round((shopEarnPerTileHour(s.unlockLevel) * s.size * s.size * bonus * s.periodMs) / HOUR_MS);
  const cost = Math.round((earn * HOUR_MS * SHOP_PAYBACK_HOURS) / s.periodMs);
  return { ...s, earn, cost, resale: resaleOf(cost) };
}

export const ALL_SHOPS: readonly ShopDef[] = TABLE.map(shopOf);

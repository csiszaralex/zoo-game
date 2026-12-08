import { HOUR_MS, TICKET_PRICE, TRASH_PENALTY_MAX, TRASH_PENALTY_PER_PIECE, VISITORS_PER_ATTRACTIVENESS, SHOP_ACCRUAL_CAP_MS, getDecoration, getHabitat, getPath, getShop, getStock, liveGenesOf, mainBuildingCapMs, getStorage, type StockItem } from '../data';
import { animalAttractiveness } from './genetics';
import { NEIGHBOUR_DIRS, connectedObjectIds, footprint, tileKey } from './grid';
import type { DecorObj, GameState, HabitatObj, PathObj, ShopObj } from './types';

/** The path tiles with a neighbour bonus (stone, fancy) side by side with `obj`'s footprint, each counted once. */
function bonusPathsBeside(state: Pick<GameState, 'objects'>, obj: HabitatObj | DecorObj): PathObj[] {
  const own = new Set(footprint(obj).map((t) => tileKey(t.x, t.y)));
  const beside = new Set<string>();
  for (const t of footprint(obj)) {
    for (const [dx, dy] of NEIGHBOUR_DIRS) {
      const key = tileKey(t.x + dx, t.y + dy);
      if (!own.has(key)) beside.add(key);
    }
  }
  return state.objects.filter(
    (o): o is PathObj => o.kind === 'path' && getPath(o.pathType).neighbourBonus > 0 && beside.has(tileKey(o.x, o.y)),
  );
}

/**
 * How many bonus path tiles (spec "Úttípusok": stone, fancy) touch a side of `obj`'s footprint. A tile under the object
 * itself (a bench's own path) does not count.
 */
export function pathBonusTiles(state: Pick<GameState, 'objects'>, obj: HabitatObj | DecorObj): number {
  return bonusPathsBeside(state, obj).length;
}

/** The parts of a habitat's or decoration's attractiveness: `total = (own + animals) * (1 + bonusPct)`. */
export interface AttractivenessParts {
  own: number;
  animals: number;
  /** The path neighbour bonus: each bonus tile beside the object adds its type's neighbourBonus (0.03 = +3%). */
  bonusPct: number;
  total: number;
}

/** What `obj` adds to the zoo's attractiveness at `at`, by part (a cub or a variant counting more). */
export function attractivenessOf(state: Pick<GameState, 'objects'>, obj: HabitatObj | DecorObj, at: number): AttractivenessParts {
  const own = obj.kind === 'habitat' ? getHabitat(obj.defId).attractiveness : getDecoration(obj.defId).attractiveness;
  const animals =
    obj.kind === 'habitat' ? obj.animals.reduce((sum, a) => sum + animalAttractiveness(a, at, liveGenesOf(a.speciesId)), 0) : 0;
  const bonusPct = bonusPathsBeside(state, obj).reduce((sum, p) => sum + getPath(p.pathType).neighbourBonus, 0);
  return { own, animals, bonusPct, total: (own + animals) * (1 + bonusPct) };
}

/** Sum of connected habitats and decorations (attractivenessOf); shops and paths add nothing. */
export function attractiveness(state: GameState, at: number): number {
  const connected = connectedObjectIds(state);
  let total = 0;
  for (const o of state.objects) {
    if (connected.has(o.id) && (o.kind === 'habitat' || o.kind === 'decor')) total += attractivenessOf(state, o, at).total;
  }
  return total;
}

/** Share of the visitors the trash on the ground keeps away: 1% per piece, at most 30% (spec "Szemét"). */
export function trashPenalty(state: Pick<GameState, 'objects'>): number {
  let pieces = 0;
  for (const o of state.objects) if (o.kind === 'path') pieces += o.trash;
  return Math.min(TRASH_PENALTY_MAX, pieces * TRASH_PENALTY_PER_PIECE);
}

/** Visitors an hour: the attractiveness, less the share the trash keeps away (trashPenalty). */
export function visitorsPerHour(state: GameState, at: number): number {
  return attractiveness(state, at) * (1 - trashPenalty(state)) * VISITORS_PER_ATTRACTIVENESS;
}

/**
 * Admission coins earned from `settledAt` to `to` at the visitors of `state`, counting only the time inside the accrual
 * cap that runs from the last collection (mainBuildingCapMs); a backwards clock earns nothing.
 */
function admissionsSince(state: GameState, to: number): number {
  const { lastCollectedAt, settledAt } = state.mainBuilding;
  const capEnd = lastCollectedAt + mainBuildingCapMs(state.level);
  const ms = Math.max(0, Math.min(to, capEnd) - Math.max(settledAt, lastCollectedAt));
  return (visitorsPerHour(state, to) * TICKET_PRICE * ms) / HOUR_MS;
}

/** Admission coins waiting in the main building (integer): the banked ones and those accrued since. */
export function pendingMainBuilding(state: GameState, now: number): number {
  return Math.floor(state.mainBuilding.banked + admissionsSince(state, now));
}

/**
 * Banks the admissions earned up to `at` at the visitors the zoo has now, before something changes them (the trash on
 * the ground: a piece falls, a tile is cleaned). Each stretch is then paid at its own visitors, so the order of
 * cleaning and collecting does not matter.
 */
export function settleAdmissions(state: GameState, at: number): GameState {
  const mb = state.mainBuilding;
  if (at <= mb.settledAt) return state;
  return { ...state, mainBuilding: { ...mb, banked: mb.banked + admissionsSince(state, at), settledAt: at } };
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

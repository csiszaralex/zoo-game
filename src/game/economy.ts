import { AREA_SHOP_TILES, HOME_BONUS, HOUR_MS, REPEAT_ATTRACTIVENESS, REPEAT_DECOR_MIN, REPEAT_DECOR_RADIUS, TICKET_PRICE, TRASH_PENALTY_MAX, TRASH_PENALTY_PER_PIECE, VISITORS_PER_ATTRACTIVENESS, SHOP_TILES_BASE, SHOP_TILES_LEVELS, SHOP_TILES_MAX, getDecoration, equipmentBonus, getHabitat, getPath, getShop, getSpecies, getStock, liveGenesOf, getStorage, resaleOf, stockDiscountPercent, type HabitatDef, type ParkRules, type StockItem } from '../data';
import { careBonusActive } from './careBonus';
import { animalAttractiveness } from './genetics';
import { NEIGHBOUR_DIRS, besideLandscape, connectedObjectIds, footprint, perObjects, tileDistance, tileKey } from './grid';
import { mainCapMs, parkRules, shopCapMs } from './traits';
import type { DecorObj, GameState, HabitatObj, PathObj, ShopObj } from './types';

/** The path tiles with a neighbour bonus (stone, fancy) by their tile, with their place among the objects. */
const bonusPaths = perObjects(
  (objects) => new Map(objects.flatMap((o, index) => (o.kind === 'path' && getPath(o.pathType).neighbourBonus > 0 ? [[tileKey(o.x, o.y), { path: o, index }] as const] : []))),
);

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
  // In the order of the objects, so that adding their bonuses up rounds the same way whichever tile comes first.
  const bonus = bonusPaths(state);
  return [...beside].flatMap((key) => bonus.get(key) ?? []).sort((a, b) => a.index - b.index).map(({ path }) => path);
}

/**
 * How many bonus path tiles (spec "Úttípusok": stone, fancy) touch a side of `obj`'s footprint. A tile under the object
 * itself (a bench's own path) does not count.
 */
export function pathBonusTiles(state: Pick<GameState, 'objects'>, obj: HabitatObj | DecorObj): number {
  return bonusPathsBeside(state, obj).length;
}

/**
 * The parts of a habitat's or decoration's attractiveness:
 * `total = (own + animals) * (1 + bonusPct) * repeat * careBonus * equipment * landscape`.
 */
export interface AttractivenessParts {
  /** The object's own; a decoration's is raised by the rules' decorRate. */
  own: number;
  animals: number;
  /** The path neighbour bonus: each bonus tile beside the object adds its type's neighbourBonus (0.03 = +3%). */
  bonusPct: number;
  /** Which one of its kind this is among the connected ones: of its species for a habitat, of the same decorations nearby for a decoration. 1 for the first. */
  rank: number;
  /** REPEAT_ATTRACTIVENESS to the power rank - 1: a repeated one attracts less, a decoration at least REPEAT_DECOR_MIN. */
  repeat: number;
  /** The rules' careBonusFactor while the habitat's care bonus runs (careBonusActive), otherwise 1 (and for a decoration). */
  careBonus: number;
  /** 1 + the bonus of the habitat's equipment for the species living there; 1 without either. */
  equipment: number;
  /** 1 + the rules' landscapeBonus for a habitat beside a landscape feature of a bought area, otherwise 1 (and for a decoration). */
  landscape: number;
  /** 1 + HOME_BONUS where the species living there is at home (atHome), otherwise 1 (and for a decoration). */
  home: number;
  total: number;
}

/**
 * Which habitat of its species `h` is: 1 + the connected habitats with animals of the same species before it in object
 * order (the older first). An unconnected habitat is 1 and does not count for the others.
 */
function speciesRank(state: Pick<GameState, 'objects'>, h: HabitatObj, connected: ReadonlySet<number>): number {
  const species = h.animals[0]?.speciesId;
  if (species === undefined || !connected.has(h.id)) return 1;
  let rank = 1;
  for (const o of state.objects) {
    if (o.id === h.id) break;
    if (o.kind === 'habitat' && connected.has(o.id) && o.animals[0]?.speciesId === species) rank++;
  }
  return rank;
}

/**
 * Which decoration of its kind `d` is nearby: 1 + the connected ones of the same definition within REPEAT_DECOR_RADIUS
 * before it in object order (the older first). An unconnected decoration is 1 and does not count for the others.
 */
function decorRank(state: Pick<GameState, 'objects'>, d: DecorObj, connected: ReadonlySet<number>): number {
  if (!connected.has(d.id)) return 1;
  let rank = 1;
  for (const o of state.objects) {
    if (o.id === d.id) break;
    if (o.kind === 'decor' && o.defId === d.defId && connected.has(o.id) && tileDistance(o, d) <= REPEAT_DECOR_RADIUS) rank++;
  }
  return rank;
}

/**
 * What `obj` adds to the zoo's attractiveness at `at`, by part (a cub or a variant counting more, a repeated species
 * or decoration less, a running care bonus, a piece of equipment, the landscape beside it and its species' own type more). `connected` is connectedObjectIds(state), passed in when the caller already has it.
 */
export function attractivenessOf(
  state: Pick<GameState, 'objects' | 'traits'>,
  obj: HabitatObj | DecorObj,
  at: number,
  connected: ReadonlySet<number> = connectedObjectIds(state),
): AttractivenessParts {
  const rules = parkRules(state);
  const own = obj.kind === 'habitat' ? getHabitat(obj.defId).attractiveness : getDecoration(obj.defId).attractiveness * rules.decorRate;
  const animals =
    obj.kind === 'habitat' ? obj.animals.reduce((sum, a) => sum + animalAttractiveness(a, at, liveGenesOf(a.speciesId), rules), 0) : 0;
  const bonusPct = bonusPathsBeside(state, obj).reduce((sum, p) => sum + getPath(p.pathType).neighbourBonus, 0);
  const rank = obj.kind === 'habitat' ? speciesRank(state, obj, connected) : decorRank(state, obj, connected);
  const repeat = Math.max(obj.kind === 'decor' ? REPEAT_DECOR_MIN : 0, REPEAT_ATTRACTIVENESS ** (rank - 1));
  const careBonus = obj.kind === 'habitat' && careBonusActive(obj, at) ? rules.careBonusFactor : 1;
  const equipment = obj.kind === 'habitat' ? equipmentFactor(obj) : 1;
  const landscape = obj.kind === 'habitat' && besideLandscape(obj) ? 1 + rules.landscapeBonus : 1;
  const home = obj.kind === 'habitat' && atHome(obj) ? 1 + HOME_BONUS : 1;
  const total = (own + animals) * (1 + bonusPct) * repeat * careBonus * equipment * landscape * home;
  return { own, animals, bonusPct, rank, repeat, careBonus, equipment, landscape, home, total };
}

/** Whether the habitat's animals live in their own type; not in an empty one. */
export function atHome(h: HabitatObj): boolean {
  const first = h.animals[0];
  return first !== undefined && getSpecies(first.speciesId).habitat === h.defId;
}

/** Coins turning `h` into type `to` costs: what `to` is dearer by, nothing for a cheaper type. */
export const conversionCost = (h: HabitatObj, to: HabitatDef): number => Math.max(0, to.cost - getHabitat(h.defId).cost);

/** What the equipment of `h` multiplies its attractiveness by: nothing in an empty habitat, where nobody uses it. */
function equipmentFactor(h: HabitatObj): number {
  const first = h.animals[0];
  return h.equipment && first ? 1 + equipmentBonus(h.equipment.kind, getSpecies(first.speciesId)) : 1;
}

/** Coins the equipment of `h` gives back when it is replaced or sold with the habitat. */
export const equipmentResale = (h: HabitatObj): number => (h.equipment ? resaleOf(h.equipment.cost) : 0);

/** Coins selling the (empty) habitat pays, its equipment included. */
export const habitatResale = (h: HabitatObj): number => getHabitat(h.defId).resale + equipmentResale(h);

/** Sum of connected habitats and decorations (attractivenessOf); shops and paths add nothing. */
export function attractiveness(state: GameState, at: number): number {
  const connected = connectedObjectIds(state);
  let total = 0;
  for (const o of state.objects) {
    if (connected.has(o.id) && (o.kind === 'habitat' || o.kind === 'decor')) total += attractivenessOf(state, o, at, connected).total;
  }
  return total;
}

/** Pieces of trash on the path tiles (a bin's are not on the ground). */
export function groundTrash(state: Pick<GameState, 'objects'>): number {
  let pieces = 0;
  for (const o of state.objects) if (o.kind === 'path') pieces += o.trash;
  return pieces;
}

/** Share of the visitors the trash on the ground keeps away: 1% per piece, at most 30% (spec "Szemét"). */
export function trashPenalty(state: Pick<GameState, 'objects'>): number {
  return Math.min(TRASH_PENALTY_MAX, groundTrash(state) * TRASH_PENALTY_PER_PIECE);
}

/**
 * Visitors an hour: the attractiveness, less the share the trash keeps away (trashPenalty). `attr` is
 * attractiveness(state, at), passed in by a caller that needs it several times for one state (trashDue).
 */
export function visitorsPerHour(state: GameState, at: number, attr = attractiveness(state, at)): number {
  return attr * (1 - trashPenalty(state)) * VISITORS_PER_ATTRACTIVENESS;
}

/**
 * Admission coins earned from `settledAt` to `to` at the visitors of `state`, counting only the time inside the accrual
 * cap that runs from `since` (mainCapMs); a backwards clock earns nothing.
 */
function admissionsSince(state: GameState, to: number, attr?: number): number {
  const { since, settledAt } = state.mainBuilding;
  const ms = Math.max(0, Math.min(to, since + mainCapMs(state)) - settledAt);
  return (visitorsPerHour(state, to, attr) * TICKET_PRICE * ms) / HOUR_MS;
}

/** Admission coins waiting in the main building (integer): the banked ones and those accrued since. */
export function pendingMainBuilding(state: GameState, now: number): number {
  return Math.floor(state.mainBuilding.banked + admissionsSince(state, now));
}

/**
 * Ms until the main building holds a whole coin at the visitors of now, or null when it never will: no visitors, or the
 * accrual cap comes first.
 */
export function mainBuildingWaitMs(state: GameState, now: number): number | null {
  const { banked, since, settledAt } = state.mainBuilding;
  const coinsPerMs = (visitorsPerHour(state, now) * TICKET_PRICE) / HOUR_MS;
  if (coinsPerMs <= 0) return null;
  const missing = Math.max(0, 1 - banked - admissionsSince(state, now));
  const readyAt = Math.max(now, settledAt) + missing / coinsPerMs;
  return missing > 0 && readyAt > since + mainCapMs(state) ? null : readyAt - now;
}

/**
 * Banks the admissions earned up to `at` at the visitors the zoo has now, before something changes them: a command
 * (CHANGES_VISITORS in commands.ts), a care bonus that starts or ends, a piece of trash that falls, a cub that is born or
 * grows up (time.ts). Each stretch is then paid at its own visitors, so it does not matter whether the player collects before
 * or after a change.
 *
 * While not a whole coin waits there is nothing to collect, so the accrual cap starts over at `at`. Otherwise a zoo that
 * had no visitors for the length of the cap (a new one left alone before its first habitat) would never earn again.
 */
export function settleAdmissions(state: GameState, at: number, attr?: number): GameState {
  const mb = state.mainBuilding;
  if (at <= mb.settledAt) return state;
  const banked = mb.banked + admissionsSince(state, at, attr);
  return { ...state, mainBuilding: { ...mb, since: banked < 1 ? at : mb.since, banked, settledAt: at } };
}

function shopCycles(shop: ShopObj, now: number, rules: ParkRules): { cycles: number; capped: boolean } {
  const elapsed = Math.max(0, now - shop.lastCollectedAt);
  const cap = shopCapMs(shop.defId, rules);
  return {
    cycles: Math.floor(Math.min(elapsed, cap) / getShop(shop.defId).periodMs),
    capped: elapsed >= cap,
  };
}

/** Coins waiting in a shop; 0 when it is not connected to the entrance. */
export function pendingShop(shop: ShopObj, connected: boolean, now: number, rules: ParkRules): number {
  if (!connected) return 0;
  return shopCycles(shop, now, rules).cycles * getShop(shop.defId).earn;
}

/** Ms until a connected shop's first cycle since its last collection ends; 0 once coins wait in it. */
export function shopWaitMs(shop: ShopObj, now: number): number {
  return Math.max(0, shop.lastCollectedAt + getShop(shop.defId).periodMs - now);
}

/** New lastCollectedAt after collecting: the partial cycle is kept unless the cap was reached. Never moves backwards. */
export function shopCollectedAt(shop: ShopObj, now: number, rules: ParkRules): number {
  const { cycles, capped } = shopCycles(shop, now, rules);
  if (capped) return now;
  return shop.lastCollectedAt + cycles * getShop(shop.defId).periodMs;
}

/**
 * The most tiles the shops of a zoo may cover (spec 2026-12-15-shop-curve-design.md "Az átnézés után"): one
 * more every SHOP_TILES_LEVELS levels from SHOP_TILES_BASE, at most SHOP_TILES_MAX, and AREA_SHOP_TILES more for every area bought. Only a new shop is checked against
 * it (place); a zoo over it keeps and may move its shops.
 */
export function shopTileLimit({ level, areas }: Pick<GameState, 'level' | 'areas'>): number {
  return Math.min(SHOP_TILES_MAX, SHOP_TILES_BASE + Math.floor(level / SHOP_TILES_LEVELS)) + areas.length * AREA_SHOP_TILES;
}

/** The tiles the zoo's shops cover: a 2x2 shop counts 4. */
export function shopTilesUsed(state: Pick<GameState, 'objects'>): number {
  let tiles = 0;
  for (const o of state.objects) if (o.kind === 'shop') tiles += getShop(o.defId).size ** 2;
  return tiles;
}

/** Whether a new shop of `size` fits in the tiles the park has for shops. */
export const shopFits = (state: Pick<GameState, 'objects' | 'level' | 'areas'>, size: number): boolean => shopTilesUsed(state) + size ** 2 <= shopTileLimit(state);

/** Coins buyStock charges for `amount` units of `item` at once, the bulk discount taken off, in whole coins. */
export function stockCost(item: StockItem, amount: number): number {
  return Math.round((getStock(item).price * amount * (100 - stockDiscountPercent(amount))) / 100);
}

/** What each of `items` lacks to its capacity, the full ones left out. */
export const missingStock = (state: Pick<GameState, 'objects' | 'stock'>, items: readonly StockItem[]): { item: StockItem; amount: number }[] =>
  items.map((item) => ({ item, amount: stockCapacity(state, item) - state.stock[item] })).filter((m) => m.amount > 0);

/** Coins fillStock charges: each item is a purchase of its own, with the discount its amount earns. */
export const fillCost = (state: Pick<GameState, 'objects' | 'stock'>, items: readonly StockItem[]): number =>
  missingStock(state, items).reduce((sum, m) => sum + stockCost(m.item, m.amount), 0);

/** The most of `item` the stock can hold: its base capacity plus what every storage building adds. */
export function stockCapacity(state: Pick<GameState, 'objects'>, item: StockItem): number {
  let total = getStock(item).baseCapacity;
  for (const o of state.objects) if (o.kind === 'storage') total += getStorage(o.defId).capacity[item] ?? 0;
  return total;
}

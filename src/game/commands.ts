import {
  ALL_HABITATS,
  BIN_ID,
  BREEDING,
  CARE_BONUS_MS,
  CARE_MIN_EMPTINESS,
  FIRST_CARE_OF_DAY_FACTOR,
  CENTRE_SLOTS,
  EQUIPMENT_UNLOCK_LEVEL,
  equipmentCost,
  getArea,
  nextCentreSlot,
  MAX_NAME_LENGTH,
  TRASH_XP_BIN,
  TRASH_XP_GROUND,
  getCentre,
  getDecoration,
  getHabitat,
  getPath,
  getShop,
  getSpecies,
  getStorage,
  holidayAt,
  ALL_STOCK,
  FINISH_UNLOCK_LEVEL,
  SAFARI_CHOICE_PREMIUM,
  SAFARI_REFILL,
  finishPremium,
  steerPremium,
  getGene,
  type AreaId,
  type CareType,
  type CentreSlotKind,
  type EquipmentKind,
  type PathDef,
  type SafariRegion,
  type Sex,
  liveGenesOf,
  type FirstStep,
  type SpeciesDef,
  type StockItem,
  type TraitId,
  choiceOf,
} from '../data';
import { albumOf, pageDone } from './album';
import { conversionCost, equipmentResale, habitatResale, pendingMainBuilding, pendingShop, settleAdmissions, shopCollectedAt, shopTileLimit, shopTilesUsed, stockCapacity, stockCost, fillCost, missingStock, visitorsPerHour } from './economy';
import { careBonusActive, earnsCareBonus } from './careBonus';
import { canPlace, connectedObjectIds, footprint, sizeOf, type GridError } from './grid';
import { cakeStands, newBirthday, parkAge } from './birthday';
import { setOwnGoal, swapGoal, type DoneGoal } from './goals';
import { arrivalMeters, careStockNeed, firstAnimalMeters, firstCareOfDay, fullMeters, habitatNeeds } from './meters';
import { addXp } from './progression';
import { canDrive, driveTo, refillTrip, safariChoices, safariCoins, safariFound, safariQuarry, startTrip } from './safari';
import { animalResale, drawBoughtGenes, steerableGenes } from './genetics';
import { isAdult } from './family';
import { freeSlots, geneTestFee, nurseryFee, pairChance, pairFee, pairingMs } from './time';
import { allAnimals, centreOf, findHabitat, inCentre, pickName, withHabitat } from './zoo';
import { parkRules, pickedTrait, traitCost } from './traits';
import { assertType } from './typeAssert';
import type { Animal, CentreObj, DecorObj, GameState, HabitatObj, PathObj, PlacedObject, OwnGoal, QuarterTurn, SafariCard } from './types';

/**
 * What a sale took away, for undoing it (undoSale): the object or the animal as it was, and the `coins` it paid. An
 * animal also carries its habitat's care bonus, which selling the last animal ends (withoutAnimal), an object the tiles
 * the shops covered before the sale (shopTilesUsed), which an older zoo may have over the limit.
 */
export type Sale =
  | { kind: 'object'; object: PlacedObject; coins: number; shopTiles: number }
  | { kind: 'animal'; habitatId: number; animal: Animal; careBonusUntil: number; coins: number };

export type Command =
  /** `turn` counts for a shop or a decoration only. */
  | { type: 'place'; kind: PlacedObject['kind']; defId?: string; x: number; y: number; turn?: QuarterTurn }
  | { type: 'move'; id: number; x: number; y: number }
  /** Turns a shop or a decoration by 90 degrees where it stands. */
  | { type: 'turn'; id: number }
  | { type: 'sell'; id: number }
  | { type: 'buyStock'; item: StockItem; amount: number }
  /** Buys what each of `items` lacks to its capacity (fillCost): all of it or nothing. */
  | { type: 'fillStock'; items: readonly StockItem[] }
  | { type: 'buyAnimal'; habitatId: number; speciesId: string; sex: Sex }
  | { type: 'sellAnimal'; habitatId: number; animalId: number }
  | { type: 'renameAnimal'; habitatId: number; animalId: number; name: string }
  /** Puts the player's star on an animal, which then cannot be sold, or takes it off. */
  | { type: 'starAnimal'; habitatId: number; animalId: number; starred: boolean }
  | { type: 'moveAnimal'; fromHabitatId: number; animalId: number; toHabitatId: number }
  /** `steer` makes that parent surely pass on the gene, for premium that comes back if no cub is born. */
  | { type: 'startPairing'; habitatId: number; maleId: number; femaleId: number; steer?: { animalId: number; geneId: string } }
  /** Ends the animal's running pairing, or its stay in the breeding centre, at once for premium. */
  | { type: 'finishNow'; what: 'pairing' | 'centre'; habitatId: number; animalId: number }
  | { type: 'buyCentreSlot'; centreId: number; kind: CentreSlotKind }
  | { type: 'startNursery'; habitatId: number; animalId: number }
  | { type: 'startGeneTest'; habitatId: number; animalId: number }
  /** `buyMissing` also buys the units the stock lacks for the dose, at their stockCost. */
  | { type: 'care'; habitatId: number; care: CareType; buyMissing?: boolean }
  | { type: 'collect'; target: 'main' | number }
  /** Puts a piece of equipment into an inhabited habitat, in place of the one there. */
  | { type: 'equip'; habitatId: number; equipment: EquipmentKind }
  /** Buys an area beside the plot for good. */
  | { type: 'buyArea'; area: AreaId }
  /** Picks a trait for the park, in place of the one from the same choice (src/game/traits.ts). */
  | { type: 'pickTrait'; trait: TraitId }
  | { type: 'cleanTrash'; pathId: number }
  | { type: 'emptyBin'; binId: number }
  | { type: 'undoSale'; sale: Sale }
  /** Gives up the first steps (src/game/firstSteps.ts) and the rewards not paid yet. */
  | { type: 'skipFirstSteps' }
  /** Swaps the goal for now or for the week (src/game/goals.ts). */
  /** Turns a habitat into type `to` with everything in it, for the difference in price; a cheaper type is free and pays nothing back. */
  | { type: 'convertHabitat'; habitatId: number; to: string }
  | { type: 'swapGoal'; goal: 'now' | 'week' }
  | { type: 'setOwnGoal'; own: OwnGoal | null }
  /** The player has seen the card of the park's last birthday (src/game/birthday.ts). */
  | { type: 'seeBirthday' }
  /** The safari (src/game/safari.ts): starting a trip (after the chosen gene's carrier, for premium), driving to card `to`, buying the trip's one refill. */
  | { type: 'startSafari'; region: SafariRegion; geneId?: string }
  | { type: 'driveSafari'; to: number }
  | { type: 'refillSafari' }
  /** Ends the trip. An animal that was found moves in as a `sex`, or pays coins without a `home`. */
  | { type: 'endSafari'; home?: { habitatId: number; sex: Sex } };

export const COMMAND_ERRORS = [
  'outOfBounds',
  'occupied',
  'entranceBlocked',
  'needsPath',
  'landscape',
  'notEnoughCoins',
  'locked',
  'notFound',
  'stockFull',
  'habitatNotEmpty',
  'habitatFull',
  'wrongSpecies',
  'notNeeded',
  'notEnoughStock',
  'nothingToCollect',
  'notConnected',
  'invalidName',
  'wrongSex',
  'notAdult',
  'busy',
  'tooRelated',
  'alreadyBuilt',
  'noCentre',
  'centreFull',
  'noTestPlace',
  'inCentre',
  'starred',
  'centreBusy',
  'overCapacity',
  'shopLimit',
  'decorOnPath',
  'pageNotDone',
  'trophyStands',
  'cakeStands',
  'offSeason',
  'noTrip',
  'noFuel',
  'notEnoughPremium',
] as const;
export type CommandError = (typeof COMMAND_ERRORS)[number];

// Compile-time check: every GridError is a CommandError.
assertType<GridError extends CommandError ? true : false>();

export type GameEvent =
  | { type: 'levelUp'; level: number; coins: number; premium: number }
  | { type: 'xpGained'; amount: number; habitatId: number; care: CareType }
  | { type: 'collected'; target: 'main' | number; coins: number }
  /** A cub was born; `xp` is what the birth gave (the reference player counts it with the care XP). */
  | { type: 'born'; habitatId: number; animalId: number; speciesId: string; name: string; xp: number }
  /** `premium` came back: what steering a gene had cost. */
  | { type: 'pairingFailed'; habitatId: number; premium?: number }
  | { type: 'grownUp'; habitatId: number; animalId: number }
  | { type: 'geneTested'; habitatId: number; animalId: number }
  /** Trash picked up from path `id` or emptied from bin `id`, for `xp`. */
  | { type: 'cleaned'; id: number; xp: number }
  /** A placed object or an animal was sold for `coins` (a shop's uncollected income included); `sale` undoes it. */
  | { type: 'sold'; coins: number; sale: Sale }
  | { type: 'animalBought'; habitatId: number; animalId: number; speciesId: string; name: string }
  /** A card of the safari was turned over. */
  | { type: 'safariCard'; found: SafariCard['hides'] }
  | { type: 'stockBought'; item: StockItem; amount: number }
  | { type: 'stockFilled' }
  | { type: 'areaBought'; area: AreaId }
  /** A care started habitat `habitatId`'s care bonus, running until `until`; extending a running one says nothing. */
  | { type: 'careBonus'; habitatId: number; until: number }
  /** A first step was reached and paid (payFirstSteps); the one that ends the list also pays premium. */
  | { type: 'firstStep'; step: FirstStep; coins: number; premium: number }
  /** A goal was reached and paid (trackGoals). */
  | { type: 'goalDone'; goal: DoneGoal; coins: number; premium: number };

export type CommandResult =
  | { ok: true; state: GameState; events: GameEvent[] }
  /** `level` is the one that opens it when the error is 'locked'. */
  | { ok: false; error: CommandError; level?: number };

/** Every error but 'locked', which comes with its level (locked). */
type Refusal = Exclude<CommandError, 'locked'>;
const fail = (error: Refusal): CommandResult => ({ ok: false, error });
const locked = (level: number): CommandResult => ({ ok: false, error: 'locked', level });
const success = (state: GameState, events: GameEvent[] = []): CommandResult => ({ ok: true, state, events });

type PlaceCmd = Extract<Command, { type: 'place' }>;

interface Def {
  unlockLevel: number;
  cost: number;
  size: number;
  pathOnly: boolean;
}

/** Looks up the definition for a placeable kind; null when defId is missing or unknown. */
function defFor(kind: PlaceCmd['kind'], defId: string | undefined): Def | null {
  try {
    if (kind === 'path') return { ...getPath(defId ?? 'dirt'), size: 1, pathOnly: false };
    if (defId === undefined) return null;
    if (kind === 'habitat') return { ...getHabitat(defId), pathOnly: false };
    if (kind === 'shop') return { ...getShop(defId), pathOnly: false };
    if (kind === 'centre') return { ...getCentre(defId), pathOnly: false };
    if (kind === 'storage') return { ...getStorage(defId), pathOnly: false };
    // A golden statue is free and has no level of its own: the finished page is its condition (place).
    if (kind === 'trophy') return { ...getSpecies(defId), unlockLevel: 0, cost: 0, size: 1, pathOnly: false };
    // So is the cake of a birthday the park has had (place).
    if (kind === 'birthday') return { unlockLevel: 0, cost: 0, size: 1, pathOnly: false };
    return getDecoration(defId);
  } catch {
    return null;
  }
}

function newObject(cmd: PlaceCmd, id: number, now: number): PlacedObject | null {
  const { kind, x, y, defId, turn } = cmd;
  if (kind === 'path') return { id, kind, x, y, pathType: getPath(defId ?? 'dirt').id, trash: 0 };
  if (defId === undefined) return null;
  if (kind === 'habitat') return { id, kind, x, y, defId, animals: [], meters: fullMeters(now), birthAt: null, pairing: null, careBonusUntil: 0 };
  if (kind === 'shop') return { id, kind, x, y, defId, turn, lastCollectedAt: now };
  if (kind === 'centre') return { id, kind, x, y, defId, slots: [{ kind: CENTRE_SLOTS[0]!.kind, job: null }] };
  if (kind === 'storage' || kind === 'trophy' || kind === 'birthday') return { id, kind, x, y, defId };
  return { id, kind, x, y, defId, turn, fill: 0 };
}

const hasTrophy = (state: GameState, speciesId: string): boolean => state.objects.some((o) => o.kind === 'trophy' && o.defId === speciesId);

function place(state: GameState, cmd: PlaceCmd, now: number): CommandResult {
  const def = defFor(cmd.kind, cmd.defId);
  if (!def) return fail('notFound');
  if (def.unlockLevel > state.level) return locked(def.unlockLevel);
  if ('holiday' in def && def.holiday && def.holiday !== holidayAt(now)) return fail('offSeason');
  if (cmd.kind === 'centre' && state.objects.some((o) => o.kind === 'centre')) return fail('alreadyBuilt');
  if (cmd.kind === 'trophy') {
    if (!pageDone(albumOf(state), cmd.defId!)) return fail('pageNotDone');
    if (hasTrophy(state, cmd.defId!)) return fail('trophyStands');
  }
  if (cmd.kind === 'birthday') {
    const year = Number(cmd.defId);
    if (String(year) !== cmd.defId || !Number.isInteger(year) || year < 1 || year > parkAge(state, now)) return fail('notFound');
    if (cakeStands(state, year)) return fail('cakeStands');
  }
  // The shop tile limit holds for new shops only: move does not check it, so an older zoo over it keeps its shops.
  if (cmd.kind === 'shop' && shopTilesUsed(state) + def.size ** 2 > shopTileLimit(state)) return fail('shopLimit');
  if (cmd.kind === 'path') {
    const old = state.objects.find((o): o is PathObj => o.kind === 'path' && o.x === cmd.x && o.y === cmd.y);
    if (old) return replacePath(state, old, getPath(cmd.defId ?? 'dirt'));
  }
  const gridError = canPlace(
    state,
    cmd.kind,
    def.size,
    cmd.x,
    cmd.y,
    undefined,
    cmd.kind === 'decor' ? { pathOnly: def.pathOnly } : undefined,
  );
  if (gridError) return fail(gridError);
  if (state.coins < def.cost) return fail('notEnoughCoins');
  const obj = newObject(cmd, state.nextId, now);
  if (!obj) return fail('notFound');
  return success({
    ...state,
    coins: state.coins - def.cost,
    nextId: state.nextId + 1,
    objects: [...state.objects, obj],
  });
}

/**
 * A path laid over a path of another type takes its place (spec "Út útra"): the old one goes without a refund, the new
 * one costs its full price. The tile keeps its id, its trash and whatever stands on it; the same type again is occupied.
 */
function replacePath(state: GameState, old: PathObj, def: PathDef): CommandResult {
  if (old.pathType === def.id) return fail('occupied');
  if (state.coins < def.cost) return fail('notEnoughCoins');
  return success({
    ...state,
    coins: state.coins - def.cost,
    objects: state.objects.map((o) => (o.id === old.id ? { ...old, pathType: def.id } : o)),
  });
}

function move(state: GameState, cmd: Extract<Command, { type: 'move' }>): CommandResult {
  const obj = state.objects.find((o) => o.id === cmd.id);
  if (!obj || obj.kind === 'path') return fail('notFound');
  const def = defFor(obj.kind, obj.defId);
  if (!def) return fail('notFound');
  const gridError = canPlace(
    state,
    obj.kind,
    def.size,
    cmd.x,
    cmd.y,
    obj.id,
    obj.kind === 'decor' ? { pathOnly: def.pathOnly } : undefined,
  );
  if (gridError) return fail(gridError);
  return success({
    ...state,
    objects: state.objects.map((o) => (o.id === obj.id ? { ...o, x: cmd.x, y: cmd.y } : o)),
  });
}

/** The quarter turn after `turn`; four make a full circle. */
export const nextTurn = (turn: QuarterTurn = 0): QuarterTurn => ((turn + 1) % 4) as QuarterTurn;

function turnObject(state: GameState, cmd: Extract<Command, { type: 'turn' }>): CommandResult {
  const obj = state.objects.find((o) => o.id === cmd.id);
  if (obj?.kind !== 'shop' && obj?.kind !== 'decor') return fail('notFound');
  const turned = { ...obj, turn: nextTurn(obj.turn) };
  return success({ ...state, objects: state.objects.map((o) => (o.id === obj.id ? turned : o)) });
}

function pathOnlyDecorOn(state: GameState, path: PlacedObject): boolean {
  return state.objects.some(
    (o) =>
      o.kind === 'decor' &&
      getDecoration(o.defId).pathOnly &&
      footprint(o).some((f) => f.x === path.x && f.y === path.y),
  );
}

/** Sells an object for its resale; a connected shop also pays the income waiting in it. */
function sell(state: GameState, cmd: Extract<Command, { type: 'sell' }>, now: number): CommandResult {
  const obj = state.objects.find((o) => o.id === cmd.id);
  if (!obj) return fail('notFound');
  let coins: number;
  if (obj.kind === 'path') {
    if (pathOnlyDecorOn(state, obj)) return fail('decorOnPath');
    coins = getPath(obj.pathType).resale;
  } else if (obj.kind === 'habitat') {
    if (obj.animals.length > 0) return fail('habitatNotEmpty');
    coins = habitatResale(obj);
  } else if (obj.kind === 'centre') {
    if (obj.slots.some((s) => s.job !== null)) return fail('centreBusy');
    coins = getCentre(obj.defId).resale;
  } else if (obj.kind === 'storage') {
    // Selling may not leave more in stock than the remaining buildings hold.
    const rest = { objects: state.objects.filter((o) => o.id !== obj.id) };
    if (ALL_STOCK.some((s) => state.stock[s.id] > stockCapacity(rest, s.id))) return fail('overCapacity');
    coins = getStorage(obj.defId).resale;
  } else if (obj.kind === 'shop') {
    coins = getShop(obj.defId).resale + pendingShop(obj, connectedObjectIds(state).has(obj.id), now, parkRules(state));
  } else if (obj.kind === 'trophy' || obj.kind === 'birthday') {
    coins = 0;
  } else {
    coins = getDecoration(obj.defId).resale;
  }
  return success(
    {
      ...state,
      coins: state.coins + coins,
      objects: state.objects.filter((o) => o.id !== obj.id),
      // The trash on a sold tile goes with it: the next piece's time, stretched by it, is scheduled again (cleanTrash).
      ...(obj.kind === 'path' && obj.trash > 0 ? { trashAt: null } : {}),
    },
    [{ type: 'sold', coins, sale: { kind: 'object', object: obj, coins, shopTiles: shopTilesUsed(state) } }],
  );
}

/**
 * Takes a sale back: what was sold returns as it was, and the coins it paid go. Refused when its place is taken by now,
 * when the coins are already spent, or when it is back already. The level lock does not apply. A second breeding centre
 * is refused, and so are shops over both the tile limit and what stood before the sale: another one may have been built
 * on the freed allowance.
 */
function undoSale(state: GameState, cmd: Extract<Command, { type: 'undoSale' }>, now: number): CommandResult {
  const { sale } = cmd;
  if (sale.kind === 'animal') return undoAnimalSale(state, sale, now);
  const obj = sale.object;
  if (state.objects.some((o) => o.id === obj.id)) return fail('notNeeded');
  if (obj.kind === 'centre' && state.objects.some((o) => o.kind === 'centre')) return fail('alreadyBuilt');
  if (obj.kind === 'trophy' && hasTrophy(state, obj.defId)) return fail('trophyStands');
  if (obj.kind === 'birthday' && cakeStands(state, Number(obj.defId))) return fail('cakeStands');
  if (obj.kind === 'shop' && shopTilesUsed(state) + sizeOf(obj) ** 2 > Math.max(shopTileLimit(state), sale.shopTiles)) return fail('shopLimit');
  const pathOnly = obj.kind === 'decor' && getDecoration(obj.defId).pathOnly;
  const gridError = canPlace(state, obj.kind, sizeOf(obj), obj.x, obj.y, undefined, { pathOnly });
  if (gridError) return fail(gridError);
  if (state.coins < sale.coins) return fail('notEnoughCoins');
  // Objects stand in the order of their ids (place appends), and the rank of a repeated species follows that order.
  const after = state.objects.findIndex((o) => o.id > obj.id);
  const at = after < 0 ? state.objects.length : after;
  return success({
    ...state,
    coins: state.coins - sale.coins,
    objects: [...state.objects.slice(0, at), obj, ...state.objects.slice(at)],
    // The returning trash stretches the next piece's time again (sell).
    ...(obj.kind === 'path' && obj.trash > 0 ? { trashAt: null } : {}),
  });
}

function undoAnimalSale(state: GameState, sale: Extract<Sale, { kind: 'animal' }>, now: number): CommandResult {
  const { animal } = sale;
  const h = findHabitat(state, sale.habitatId);
  if (!h) return fail('notFound');
  if (!state.studbook.some((a) => a.id === animal.id)) return fail('notNeeded');
  const first = h.animals[0];
  if (first && first.speciesId !== animal.speciesId) return fail('wrongSpecies');
  if (freeSlots(h, getSpecies(animal.speciesId)) <= 0) return fail('habitatFull');
  if (state.coins < sale.coins) return fail('notEnoughCoins');
  const careBonusUntil = sale.careBonusUntil >= now ? Math.max(h.careBonusUntil, sale.careBonusUntil) : h.careBonusUntil;
  return success({
    ...withHabitat(state, { ...h, animals: [...h.animals, animal], careBonusUntil }),
    coins: state.coins - sale.coins,
    studbook: state.studbook.filter((a) => a.id !== animal.id),
  });
}

function buyStock(state: GameState, cmd: Extract<Command, { type: 'buyStock' }>): CommandResult {
  if (!Number.isInteger(cmd.amount) || cmd.amount <= 0) {
    throw new Error(`buyStock amount must be a positive integer, got ${cmd.amount}`);
  }
  if (state.stock[cmd.item] + cmd.amount > stockCapacity(state, cmd.item)) return fail('stockFull');
  const total = stockCost(cmd.item, cmd.amount);
  if (state.coins < total) return fail('notEnoughCoins');
  return success(
    {
      ...state,
      coins: state.coins - total,
      stock: { ...state.stock, [cmd.item]: state.stock[cmd.item] + cmd.amount },
    },
    [{ type: 'stockBought', item: cmd.item, amount: cmd.amount }],
  );
}

function fillStock(state: GameState, { items }: Extract<Command, { type: 'fillStock' }>): CommandResult {
  const missing = missingStock(state, items);
  if (missing.length === 0) return fail('stockFull');
  const coins = state.coins - fillCost(state, items);
  if (coins < 0) return fail('notEnoughCoins');
  const stock = { ...state.stock };
  for (const { item, amount } of missing) stock[item] += amount;
  return success({ ...state, coins, stock }, [{ type: 'stockFilled' }]);
}

function buyAnimal(state: GameState, cmd: Extract<Command, { type: 'buyAnimal' }>, now: number): CommandResult {
  const h = findHabitat(state, cmd.habitatId);
  if (!h) return fail('notFound');
  let species: SpeciesDef;
  try {
    species = getSpecies(cmd.speciesId);
  } catch {
    return fail('notFound');
  }
  if (species.unlockLevel > state.level) return locked(species.unlockLevel);
  const refused = noRoom(h, species);
  if (refused) return fail(refused);
  if (state.coins < species.cost) return fail('notEnoughCoins');
  const named = pickName(state, species.id, cmd.sex);
  const drawn = drawBoughtGenes(named.state, liveGenesOf(species.id));
  const own = { name: named.name, sex: cmd.sex, genes: drawn.genes, geneTested: false };
  return moveIn({ ...drawn.state, coins: state.coins - species.cost }, h, species, own, now);
}

/** Why a new animal of `species` cannot live in `h`, or null. */
function noRoom(h: HabitatObj, species: SpeciesDef): Refusal | null {
  const first = h.animals[0];
  if (first && first.speciesId !== species.id) return 'wrongSpecies';
  return freeSlots(h, species) <= 0 ? 'habitatFull' : null;
}

/** A grown animal from outside the zoo moves into `h`, which has room for it (noRoom). */
function moveIn(state: GameState, h: HabitatObj, species: SpeciesDef, own: Pick<Animal, 'name' | 'sex' | 'genes' | 'geneTested'>, now: number): CommandResult {
  const first = h.animals[0];
  const animal: Animal = {
    id: state.nextId,
    speciesId: species.id,
    sex: own.sex,
    name: own.name,
    bornAt: now,
    motherId: null,
    fatherId: null,
    adultAt: now,
    genes: own.genes,
    restUntil: 0,
    geneTested: own.geneTested,
  };
  const isVeryFirst = state.studbook.length === 0 && allAnimals(state).length === 0;
  const meters = first ? h.meters : isVeryFirst ? firstAnimalMeters(species, now) : fullMeters(now);
  return success(
    {
      ...withHabitat(state, { ...h, animals: [...h.animals, animal], meters }),
      nextId: state.nextId + 1,
    },
    [{ type: 'animalBought', habitatId: h.id, animalId: animal.id, speciesId: species.id, name: animal.name }],
  );
}

function startSafari(state: GameState, { region, geneId }: Extract<Command, { type: 'startSafari' }>, now: number): CommandResult {
  const next = startTrip(state, region, now, geneId);
  if (!next) return fail('noTrip');
  if (geneId === undefined) return success(next);
  if (!safariChoices(state, region).some((g) => g.id === geneId)) return fail('notFound');
  if (safariQuarry(state, region)?.id === geneId) return fail('notNeeded');
  return state.premium < SAFARI_CHOICE_PREMIUM ? fail('notEnoughPremium') : success(next);
}

function driveSafari(state: GameState, to: number, now: number): CommandResult {
  const { trip } = state.safari;
  if (!trip) return fail('noTrip');
  if (!canDrive(trip, to)) return fail('noFuel');
  const { state: next, found } = driveTo(state, trip, to, now);
  return success(next, found ? [{ type: 'safariCard', found }] : []);
}

function refillSafari(state: GameState): CommandResult {
  const { trip } = state.safari;
  if (!trip || safariFound(trip)) return fail('noTrip');
  if (trip.refilled) return fail('notNeeded');
  if (state.premium < SAFARI_REFILL.premium) return fail('notEnoughPremium');
  return success(refillTrip(state, trip));
}

function endSafari(state: GameState, cmd: Extract<Command, { type: 'endSafari' }>, now: number): CommandResult {
  const { trip } = state.safari;
  if (!trip) return fail('noTrip');
  const home = { ...state, safari: { ...state.safari, trip: null } };
  if (!safariFound(trip)) return cmd.home ? fail('notFound') : success(home);
  if (!cmd.home) return success({ ...home, coins: state.coins + safariCoins(state, trip, now) });
  const gene = getGene(trip.geneId);
  const species = getSpecies(gene.speciesId);
  const h = findHabitat(state, cmd.home.habitatId);
  if (!h) return fail('notFound');
  const refused = noRoom(h, species);
  if (refused) return fail(refused);
  const genes = Object.fromEntries(liveGenesOf(species.id).map((g) => [g.id, g.id === gene.id ? 1 : 0])) as Animal['genes'];
  const named = pickName(home, species.id, cmd.home.sex);
  return moveIn(named.state, h, species, { name: named.name, sex: cmd.home.sex, genes, geneTested: true }, now);
}

function renameAnimal(state: GameState, cmd: Extract<Command, { type: 'renameAnimal' }>): CommandResult {
  const h = findHabitat(state, cmd.habitatId);
  const animal = h?.animals.find((a) => a.id === cmd.animalId);
  if (!h || !animal) return fail('notFound');
  const name = cmd.name.trim();
  if (name.length === 0 || name.length > MAX_NAME_LENGTH) return fail('invalidName');
  return success(withHabitat(state, { ...h, animals: h.animals.map((a) => (a.id === animal.id ? { ...a, name } : a)) }));
}

function starAnimal(state: GameState, cmd: Extract<Command, { type: 'starAnimal' }>): CommandResult {
  const h = findHabitat(state, cmd.habitatId);
  const animal = h?.animals.find((a) => a.id === cmd.animalId);
  if (!h || !animal) return fail('notFound');
  if ((animal.starred ?? false) === cmd.starred) return fail('notNeeded');
  return success(withHabitat(state, { ...h, animals: h.animals.map((a) => (a.id === animal.id ? { ...a, starred: cmd.starred } : a)) }));
}

/**
 * Moves an animal, unchanged and for free, into another habitat. An empty target takes the source's meters; a non-empty
 * one averages them with the arriving animal's (arrivalMeters).
 */
function moveAnimal(state: GameState, cmd: Extract<Command, { type: 'moveAnimal' }>, now: number): CommandResult {
  const from = findHabitat(state, cmd.fromHabitatId);
  const to = findHabitat(state, cmd.toHabitatId);
  const animal = from?.animals.find((a) => a.id === cmd.animalId);
  if (!from || !to || !animal) return fail('notFound');
  if (inPairing(from, animal.id)) return fail('busy');
  if (inCentre(state, animal.id)) return fail('inCentre');
  if (from.id === to.id) return fail('notNeeded');
  const first = to.animals[0];
  if (first && first.speciesId !== animal.speciesId) return fail('wrongSpecies');
  if (freeSlots(to, getSpecies(animal.speciesId)) <= 0) return fail('habitatFull');
  const left = withoutAnimal(from, animal.id);
  const arrived = { ...to, animals: [...to.animals, animal], meters: first ? arrivalMeters(to, from, now) : from.meters };
  return success(withHabitat(withHabitat(state, left), arrived));
}

/** `h` without animal `animalId`; a habitat left empty loses its care bonus, so its own attractiveness is not raised. */
function withoutAnimal(h: HabitatObj, animalId: number): HabitatObj {
  const animals = h.animals.filter((a) => a.id !== animalId);
  return { ...h, animals, careBonusUntil: animals.length > 0 ? h.careBonusUntil : 0 };
}

function inPairing(h: HabitatObj, animalId: number): boolean {
  return h.pairing?.maleId === animalId || h.pairing?.femaleId === animalId;
}

function startPairing(state: GameState, cmd: Extract<Command, { type: 'startPairing' }>, now: number): CommandResult {
  const h = findHabitat(state, cmd.habitatId);
  const male = h?.animals.find((a) => a.id === cmd.maleId);
  const female = h?.animals.find((a) => a.id === cmd.femaleId);
  if (!h || !male || !female) return fail('notFound');
  if (male.sex !== 'm' || female.sex !== 'f') return fail('wrongSex');
  if (!isAdult(male, now) || !isAdult(female, now)) return fail('notAdult');
  if (h.pairing || male.restUntil > now || female.restUntil > now) return fail('busy');
  if (pairChance(state, male.id, female.id) <= 0) return fail('tooRelated');
  const species = getSpecies(male.speciesId);
  if (freeSlots(h, species) <= 0) return fail('habitatFull');
  const fee = pairFee(species);
  if (state.coins < fee) return fail('notEnoughCoins');
  const pairing = { maleId: male.id, femaleId: female.id, endsAt: now + pairingMs(state, species) };
  const { steer } = cmd;
  if (!steer) return success({ ...withHabitat(state, { ...h, pairing }), coins: state.coins - fee });
  const parent = [male, female].find((a) => a.id === steer.animalId);
  if (!parent) return fail('notFound');
  if (!steerableGenes(parent).some((g) => g.id === steer.geneId)) return fail('notNeeded');
  const premium = state.premium - steerPremium(species);
  if (premium < 0) return fail('notEnoughPremium');
  return success({ ...withHabitat(state, { ...h, pairing: { ...pairing, steer } }), coins: state.coins - fee, premium });
}

/** Brings the end of a job forward to `now`; advanceTime, which follows every command, then ends it as usual. */
function finishNow(state: GameState, cmd: Extract<Command, { type: 'finishNow' }>, now: number): CommandResult {
  const h = findHabitat(state, cmd.habitatId);
  if (!h) return fail('notFound');
  const centre = centreOf(state);
  const slot = centre?.slots.find((s) => s.job?.animalId === cmd.animalId);
  const pairing = inPairing(h, cmd.animalId) ? h.pairing : null;
  const job = cmd.what === 'pairing' ? pairing : slot?.job;
  if (!job) return fail('notFound');
  if (state.level < FINISH_UNLOCK_LEVEL) return locked(FINISH_UNLOCK_LEVEL);
  if (job.endsAt <= now) return fail('notNeeded');
  const premium = state.premium - finishPremium(job.endsAt - now);
  if (premium < 0) return fail('notEnoughPremium');
  const paid = { ...state, premium };
  if (cmd.what === 'pairing') return success(withHabitat(paid, { ...h, pairing: { ...pairing!, endsAt: now } }));
  const slots = centre!.slots.map((s) => (s === slot ? { ...s, job: { ...s.job!, endsAt: now } } : s));
  const early = { ...paid, objects: state.objects.map((o) => (o.id === centre!.id ? { ...centre!, slots } : o)) };
  if (slot!.kind !== 'nursery') return success(early);
  return success(withHabitat(early, { ...h, animals: h.animals.map((a) => (a.id === cmd.animalId ? { ...a, adultAt: now } : a)) }));
}

/** Buys the centre's next place of the asked kind (nextCentreSlot) once its level is reached. */
function buyCentreSlot(state: GameState, cmd: Extract<Command, { type: 'buyCentreSlot' }>): CommandResult {
  const centre = state.objects.find((o): o is CentreObj => o.id === cmd.centreId && o.kind === 'centre');
  if (!centre) return fail('notFound');
  const next = nextCentreSlot(centre.slots, cmd.kind);
  if (!next) return fail('notNeeded');
  if (next.unlockLevel > state.level) return locked(next.unlockLevel);
  if (state.coins < next.cost) return fail('notEnoughCoins');
  const bought: CentreObj = { ...centre, slots: [...centre.slots, { kind: next.kind, job: null }] };
  return success({ ...state, coins: state.coins - next.cost, objects: state.objects.map((o) => (o.id === centre.id ? bought : o)) });
}

/**
 * Puts an animal of a habitat into a free centre place of `kind` until `endsAt`, for `fee`; `check` refuses an
 * animal the place is not for. The animal stays in its habitat (and in its headcount) meanwhile.
 */
function startCentreJob(
  state: GameState,
  cmd: { habitatId: number; animalId: number },
  kind: CentreSlotKind,
  check: (a: Animal) => Refusal | null,
  job: (a: Animal, species: SpeciesDef) => { endsAt: number; fee: number; animal: Animal },
): CommandResult {
  const h = findHabitat(state, cmd.habitatId);
  const animal = h?.animals.find((a) => a.id === cmd.animalId);
  if (!h || !animal) return fail('notFound');
  const centre = centreOf(state);
  if (!centre) return fail('noCentre');
  const refused = check(animal);
  if (refused) return fail(refused);
  if (inCentre(state, animal.id)) return fail('inCentre');
  const slot = centre.slots.findIndex((s) => s.kind === kind && s.job === null);
  // A centre starts with a nursery place; the first gene test place is bought.
  if (slot < 0) return fail(kind === 'geneTest' && !centre.slots.some((s) => s.kind === kind) ? 'noTestPlace' : 'centreFull');
  const { endsAt, fee, animal: changed } = job(animal, getSpecies(animal.speciesId));
  if (state.coins < fee) return fail('notEnoughCoins');
  const slots = centre.slots.map((s, i) => (i === slot ? { ...s, job: { habitatId: h.id, animalId: animal.id, endsAt } } : s));
  const withJob = { ...state, coins: state.coins - fee, objects: state.objects.map((o) => (o.id === centre.id ? { ...centre, slots } : o)) };
  return success(withHabitat(withJob, { ...h, animals: h.animals.map((a) => (a.id === animal.id ? changed : a)) }));
}

/** A cub grows up in the nursery within the rarity's nursery time. */
function startNursery(state: GameState, cmd: Extract<Command, { type: 'startNursery' }>, now: number): CommandResult {
  return startCentreJob(
    state,
    cmd,
    'nursery',
    (a) => (isAdult(a, now) ? 'notNeeded' : null),
    (a, species) => {
      const adultAt = Math.min(a.adultAt, now + BREEDING.nurseryMs[species.rarity - 1]!);
      return { endsAt: adultAt, fee: nurseryFee(species), animal: { ...a, adultAt } };
    },
  );
}

/** A gene test shows the animal's genes after the rules' geneTestMs. */
function startGeneTest(state: GameState, cmd: Extract<Command, { type: 'startGeneTest' }>, now: number): CommandResult {
  const rules = parkRules(state);
  return startCentreJob(
    state,
    cmd,
    'geneTest',
    (a) => (a.geneTested ? 'notNeeded' : null),
    (a, species) => ({ endsAt: now + rules.geneTestMs, fee: geneTestFee(species, rules), animal: a }),
  );
}

function sellAnimal(state: GameState, cmd: Extract<Command, { type: 'sellAnimal' }>): CommandResult {
  const h = findHabitat(state, cmd.habitatId);
  const animal = h?.animals.find((a) => a.id === cmd.animalId);
  if (!h || !animal) return fail('notFound');
  if (inPairing(h, animal.id)) return fail('busy');
  if (inCentre(state, animal.id)) return fail('inCentre');
  if (animal.starred) return fail('starred');
  const coins = animalResale(animal);
  return success(
    {
      ...withHabitat(state, withoutAnimal(h, animal.id)),
      coins: state.coins + coins,
      studbook: [...state.studbook, animal],
    },
    [{ type: 'sold', coins, sale: { kind: 'animal', habitatId: h.id, animal, careBonusUntil: h.careBonusUntil, coins } }],
  );
}

function care(state: GameState, cmd: Extract<Command, { type: 'care' }>, now: number): CommandResult {
  const h = findHabitat(state, cmd.habitatId);
  if (!h) return fail('notFound');
  const first = h.animals[0];
  if (!first) return fail('notNeeded');
  const species = getSpecies(first.speciesId);
  const emptiness = habitatNeeds(h, now)[cmd.care];
  if (emptiness < CARE_MIN_EMPTINESS) return fail('notNeeded');
  const count = h.animals.length;
  let { stock, coins } = state;
  const need = careStockNeed(species, count, cmd.care, emptiness);
  if (need) {
    const missing = Math.max(0, need.units - stock[need.item]);
    if (missing > 0) {
      if (!cmd.buyMissing) return fail('notEnoughStock');
      const cost = stockCost(need.item, missing);
      if (coins < cost) return fail('notEnoughCoins');
      coins -= cost;
    }
    // The bought units go straight into the dose, so the stock's capacity does not matter to them.
    stock = { ...stock, [need.item]: stock[need.item] + missing - need.units };
  }
  const cared = { ...h, meters: { ...h.meters, [cmd.care]: { lastFilledAt: now } } };
  // Every meter well filled starts the care bonus, or extends a running one (src/game/careBonus.ts). A new bonus raises
  // the visitors, so the admissions up to now are banked first at the visitors without it (settleAdmissions).
  const earns = earnsCareBonus(cared, now);
  const starts = earns && !careBonusActive(h, now);
  const careBonusUntil = earns ? now + CARE_BONUS_MS : h.careBonusUntil;
  const filled = { ...withHabitat(starts ? settleAdmissions(state, now) : state, { ...cared, careBonusUntil }), stock, coins };
  const bonusEvents: GameEvent[] = starts ? [{ type: 'careBonus', habitatId: h.id, until: careBonusUntil }] : [];
  const amount = Math.round(species.xp[cmd.care] * count * emptiness * (firstCareOfDay(h, cmd.care, now) ? FIRST_CARE_OF_DAY_FACTOR : 1));
  if (amount === 0) return success(filled, bonusEvents);
  const gained = addXp(filled, amount);
  const xpEvent: GameEvent = { type: 'xpGained', amount, habitatId: h.id, care: cmd.care };
  return success(gained.state, [xpEvent, ...gained.events, ...bonusEvents]);
}

/** Puts a piece of equipment into a habitat; the one it replaces pays its resale into the price. */
function equip(state: GameState, cmd: Extract<Command, { type: 'equip' }>): CommandResult {
  const h = findHabitat(state, cmd.habitatId);
  if (!h) return fail('notFound');
  if (state.level < EQUIPMENT_UNLOCK_LEVEL) return locked(EQUIPMENT_UNLOCK_LEVEL);
  const first = h.animals[0];
  if (!first || h.equipment?.kind === cmd.equipment) return fail('notNeeded');
  const cost = equipmentCost(getHabitat(h.defId), getSpecies(first.speciesId));
  const coins = state.coins + equipmentResale(h) - cost;
  if (coins < 0) return fail('notEnoughCoins');
  return success({ ...withHabitat(state, { ...h, equipment: { kind: cmd.equipment, cost } }), coins });
}

function convertHabitat(state: GameState, cmd: Extract<Command, { type: 'convertHabitat' }>): CommandResult {
  const h = findHabitat(state, cmd.habitatId);
  const to = ALL_HABITATS.find((d) => d.id === cmd.to);
  if (!h || !to) return fail('notFound');
  if (h.defId === to.id) return fail('notNeeded');
  if (state.level < to.unlockLevel) return locked(to.unlockLevel);
  const coins = state.coins - conversionCost(h, to);
  if (coins < 0) return fail('notEnoughCoins');
  return success({ ...withHabitat(state, { ...h, defId: to.id }), coins });
}

function buyArea(state: GameState, { area }: Extract<Command, { type: 'buyArea' }>): CommandResult {
  const def = getArea(area);
  if (state.areas.includes(area)) return fail('notNeeded');
  if (state.level < def.unlockLevel) return locked(def.unlockLevel);
  if (state.coins < def.cost) return fail('notEnoughCoins');
  return success({ ...state, coins: state.coins - def.cost, areas: [...state.areas, area] }, [{ type: 'areaBought', area }]);
}

/**
 * Gives the park a trait. The new rules hold from `now` on: the admissions up to now are banked (CHANGES_VISITORS), and
 * a change of how long the shops earn collects them, so nobody loses waiting coins or is paid for hours already past.
 */
function pickTrait(state: GameState, { trait }: Extract<Command, { type: 'pickTrait' }>, now: number): CommandResult {
  const choice = choiceOf(trait);
  if (state.level < choice.level) return locked(choice.level);
  const old = pickedTrait(state, choice);
  if (old === trait) return fail('notNeeded');
  const cost = traitCost(state, trait, visitorsPerHour(state, now));
  if (state.coins < cost) return fail('notEnoughCoins');
  let next: GameState = { ...state, coins: state.coins - cost };
  const events: GameEvent[] = [];
  if (trait === 'market' || old === 'market') {
    for (const o of state.objects) {
      const collected = o.kind === 'shop' ? collect(next, { type: 'collect', target: o.id }, now) : null;
      if (!collected?.ok) continue;
      next = collected.state;
      events.push(...collected.events);
    }
  }
  return success({ ...next, traits: [...next.traits.filter((id) => id !== old), trait] }, events);
}

function collect(state: GameState, cmd: Extract<Command, { type: 'collect' }>, now: number): CommandResult {
  if (cmd.target === 'main') {
    const coins = pendingMainBuilding(state, now);
    if (coins === 0) return fail('nothingToCollect');
    return success(
      { ...state, coins: state.coins + coins, mainBuilding: { lastCollectedAt: now, since: now, settledAt: now, banked: 0 } },
      [{ type: 'collected', target: 'main', coins }],
    );
  }
  const shop = state.objects.find((o) => o.id === cmd.target);
  if (shop?.kind !== 'shop') return fail('notFound');
  // A shop off the path earns nothing; say so instead of "nothing to collect", which reads as "wait".
  if (!connectedObjectIds(state).has(shop.id)) return fail('notConnected');
  const coins = pendingShop(shop, true, now, parkRules(state));
  if (coins === 0) return fail('nothingToCollect');
  const lastCollectedAt = shopCollectedAt(shop, now, parkRules(state));
  return success(
    {
      ...state,
      coins: state.coins + coins,
      objects: state.objects.map((o) => (o.id === shop.id ? { ...shop, lastCollectedAt } : o)),
    },
    [{ type: 'collected', target: shop.id, coins }],
  );
}

/** Takes away the trash of a path tile (`pieces` on the ground) or a bin and pays `pieces * perPiece` XP. */
function clean(state: GameState, obj: PathObj | DecorObj, pieces: number, perPiece: number): CommandResult {
  if (pieces === 0) return fail('nothingToCollect');
  const emptied: PlacedObject = obj.kind === 'path' ? { ...obj, trash: 0 } : { ...obj, fill: 0 };
  const xp = pieces * perPiece;
  const gained = addXp({ ...state, objects: state.objects.map((o) => (o.id === obj.id ? emptied : o)) }, xp);
  return success(gained.state, [{ type: 'cleaned', id: obj.id, xp }, ...gained.events]);
}

/**
 * Cleans a path tile. It also clears the next piece's time, which the pile on the ground stretched (trashIntervalMs):
 * advanceTime schedules it again from the smaller pile.
 */
function cleanTrash(state: GameState, cmd: Extract<Command, { type: 'cleanTrash' }>): CommandResult {
  const path = state.objects.find((o) => o.id === cmd.pathId);
  if (path?.kind !== 'path') return fail('notFound');
  if (path.trash === 0) return fail('nothingToCollect');
  return clean({ ...state, trashAt: null }, path, path.trash, TRASH_XP_GROUND);
}

function emptyBin(state: GameState, cmd: Extract<Command, { type: 'emptyBin' }>): CommandResult {
  const bin = state.objects.find((o) => o.id === cmd.binId);
  if (bin?.kind !== 'decor' || bin.defId !== BIN_ID) return fail('notFound');
  return clean(state, bin, bin.fill, TRASH_XP_BIN);
}

/**
 * The commands that can change the visitors. The admissions up to `now` are banked at the visitors before such a command
 * (settleAdmissions), so it counts only from now on: nothing is paid or lost for hours already past. A care settles on its
 * own, only when it starts a care bonus.
 */
const CHANGES_VISITORS: ReadonlySet<Command['type']> = new Set([
  'place',
  'move',
  'sell',
  'undoSale',
  'buyAnimal',
  'sellAnimal',
  'moveAnimal',
  'endSafari',
  'equip',
  'convertHabitat',
  'pickTrait',
  'cleanTrash',
] satisfies Command['type'][]);

export function applyCommand(state: GameState, cmd: Command, now: number): CommandResult {
  const result = run(state, cmd, now);
  if (!result.ok || !CHANGES_VISITORS.has(cmd.type)) return result;
  return { ...result, state: { ...result.state, mainBuilding: settleAdmissions(state, now).mainBuilding } };
}

function run(state: GameState, cmd: Command, now: number): CommandResult {
  switch (cmd.type) {
    case 'place':
      return place(state, cmd, now);
    case 'move':
      return move(state, cmd);
    case 'turn':
      return turnObject(state, cmd);
    case 'sell':
      return sell(state, cmd, now);
    case 'buyStock':
      return buyStock(state, cmd);
    case 'fillStock':
      return fillStock(state, cmd);
    case 'buyAnimal':
      return buyAnimal(state, cmd, now);
    case 'sellAnimal':
      return sellAnimal(state, cmd);
    case 'renameAnimal':
      return renameAnimal(state, cmd);
    case 'starAnimal':
      return starAnimal(state, cmd);
    case 'moveAnimal':
      return moveAnimal(state, cmd, now);
    case 'startPairing':
      return startPairing(state, cmd, now);
    case 'buyCentreSlot':
      return buyCentreSlot(state, cmd);
    case 'startNursery':
      return startNursery(state, cmd, now);
    case 'startGeneTest':
      return startGeneTest(state, cmd, now);
    case 'care':
      return care(state, cmd, now);
    case 'collect':
      return collect(state, cmd, now);
    case 'equip':
      return equip(state, cmd);
    case 'convertHabitat':
      return convertHabitat(state, cmd);
    case 'buyArea':
      return buyArea(state, cmd);
    case 'pickTrait':
      return pickTrait(state, cmd, now);
    case 'cleanTrash':
      return cleanTrash(state, cmd);
    case 'emptyBin':
      return emptyBin(state, cmd);
    case 'undoSale':
      return undoSale(state, cmd, now);
    case 'skipFirstSteps':
      return state.firstSteps === null ? fail('notNeeded') : success({ ...state, firstSteps: null });
    case 'swapGoal':
      return swapGoal(state, cmd, now);
    case 'setOwnGoal':
      return setOwnGoal(state, cmd);
    case 'finishNow':
      return finishNow(state, cmd, now);
    case 'startSafari':
      return startSafari(state, cmd, now);
    case 'driveSafari':
      return driveSafari(state, cmd.to, now);
    case 'refillSafari':
      return refillSafari(state);
    case 'endSafari':
      return endSafari(state, cmd, now);
    case 'seeBirthday':
      return newBirthday(state, now) === null ? fail('notNeeded') : success({ ...state, birthdaySeen: parkAge(state, now) });
  }
}

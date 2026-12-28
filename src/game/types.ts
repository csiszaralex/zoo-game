import type { AreaId, CareType, CentreSlotKind, EquipmentKind, FirstStep, NowGoal, OpeningGoal, PathTypeId, SafariRegion, WeekGoal, Sex, StockItem, TraitId } from '../data';
import type { SAVE_VERSION } from './saveVersion';

export interface MeterState {
  lastFilledAt: number;
}
export interface Animal {
  id: number;
  speciesId: string;
  sex: Sex;
  /** Shown name; drawn from the species' name list (namesFor) when the animal arrives, the player can rename it. */
  name: string;
  /** When the animal was born; a bought animal counts as born when bought. */
  bornAt: number;
  /** The parents' animal ids; null for a bought animal. */
  motherId: number | null;
  fatherId: number | null;
  /** When the animal counts as grown up (isAdult): the purchase time for a bought animal (0 in a save from before the field). */
  adultAt: number;
  /** Copies (0, 1 or 2) of each of its species' live colour genes, by GeneDef id. */
  genes: Record<string, 0 | 1 | 2>;
  /** Until when it rests after a failed pairing; 0 when it never did. */
  restUntil: number;
  /** Whether a gene test of the breeding centre has shown its genes. */
  geneTested: boolean;
  /** The player's star: a starred animal cannot be sold. */
  starred?: boolean;
}
interface Base {
  id: number;
  x: number;
  y: number;
}
export interface HabitatObj extends Base {
  kind: 'habitat';
  defId: string;
  animals: Animal[];
  meters: Record<CareType, MeterState>;
  /** When the next spontaneous birth is due; null while none is scheduled (src/game/time.ts). */
  birthAt: number | null;
  /** The paid pairing running in this habitat, if any; `steer` is the parent that surely passes on a gene. */
  pairing: { maleId: number; femaleId: number; endsAt: number; steer?: { animalId: number; geneId: string } | undefined } | null;
  /** Until when the care bonus runs (still at that instant, src/game/careBonus.ts); 0 when there is none. */
  careBonusUntil: number;
  /** The piece of equipment in it and the coins it cost; absent when it has none. */
  equipment?: { kind: EquipmentKind; cost: number };
}
/** How many times a shop or a decoration is turned by 90 degrees: only its look, a footprint is always square. */
export type QuarterTurn = 0 | 1 | 2 | 3;
export interface ShopObj extends Base {
  kind: 'shop';
  defId: string;
  /** Absent when never turned, as in a save from before turning. */
  turn?: QuarterTurn;
  lastCollectedAt: number;
}
export interface DecorObj extends Base {
  kind: 'decor';
  defId: string;
  /** As ShopObj.turn. */
  turn?: QuarterTurn;
  /** Pieces of trash in a bin (0..BIN_CAPACITY); always 0 for any other decoration. */
  fill: number;
}
export interface PathObj extends Base {
  kind: 'path';
  pathType: PathTypeId;
  /** Pieces of trash lying on the tile. */
  trash: number;
}
/** A place of the breeding centre and the work running in it (an animal of a habitat, until endsAt). */
export interface CentreSlot {
  kind: CentreSlotKind;
  job: { habitatId: number; animalId: number; endsAt: number } | null;
}
export interface CentreObj extends Base {
  kind: 'centre';
  defId: string;
  /** The places bought so far, in the order they were bought (each kind in its CENTRE_SLOTS order, nextCentreSlot). */
  slots: CentreSlot[];
}
/** A storage building (src/data/storage.ts): raises the stock limits while it stands (stockCapacity). */
export interface StorageObj extends Base {
  kind: 'storage';
  defId: string;
}
/** The golden statue of a species whose page in the animal book is finished (pageDone, src/game/album.ts); it only looks good. */
export interface TrophyObj extends Base {
  kind: 'trophy';
  /** The species id. */
  defId: string;
}
/** The cake of one birthday of the park (src/game/birthday.ts); it only looks good. */
export interface BirthdayObj extends Base {
  kind: 'birthday';
  /** Which birthday: '1' for the first. */
  defId: string;
}
export type PlacedObject = HabitatObj | ShopObj | DecorObj | PathObj | CentreObj | StorageObj | TrophyObj | BirthdayObj;

/** The goal the player picked: a species or a colour variant (by gene id) the zoo never had. */
export interface OwnGoal {
  kind: 'species' | 'variant';
  id: string;
}

/** The goals (src/game/goals.ts). A reached goal (`progress` at `target`) was paid and waits for the next one. */
export interface Goals {
  /** The opening goals not reached yet; the first one is on show. */
  opening: OpeningGoal[];
  now: { kind: NowGoal; target: number; progress: number } | null;
  /** The last day a goal for now was paid (days since the epoch), and how many that day. */
  nowDay: number;
  nowPaid: number;
  week: { kind: WeekGoal; target: number; progress: number } | null;
  /** The last week a goal for the week was paid. */
  weekPaid: number;
  own: OwnGoal | null;
}

/** A card of the safari's grid. */
export interface SafariCard {
  /** Hard ground, which takes more fuel; seen before the card is turned over. */
  rough: boolean;
  hides: 'nothing' | 'tracks' | 'coins' | 'feed' | 'flat' | 'animal';
  open: boolean;
}

/** A trip under way (src/game/safari.ts). */
export interface SafariTrip {
  region: SafariRegion;
  /** The gene the animal carries, which also tells its species. */
  geneId: string;
  /** SAFARI_SIZE rows from the top, each from the left. */
  cards: SafariCard[];
  /** The card the car is on. */
  at: number;
  fuel: number;
  /** Whether the trip's one refill was bought. */
  refilled: boolean;
  /** The feed found on this trip, and what was found so far (paid already). */
  feed: StockItem;
  coins: number;
  feedGot: number;
}

export interface GameState {
  version: typeof SAVE_VERSION;
  playerId: string;
  createdAt: number;
  /** When the player was last seen playing, to the minute (src/game/away.ts); 0 in a save from before the field. */
  playedAt: number;
  seed: number;
  /** The game's random state (mulberry32, src/game/random.ts); starts from `seed`, every draw advances it. */
  rng: number;
  coins: number;
  premium: number;
  /** XP accumulated within the current level (remainder after level-ups), not lifetime XP. */
  xp: number;
  level: number;
  stock: Record<StockItem, number>;
  /**
   * The main building's admissions: collected last at `lastCollectedAt`; the accrual cap runs from `since`, that or the last time not a whole coin waited (settleAdmissions); `banked` coins (a fraction) were earned up to
   * `settledAt` at the visitors of their own time (settleAdmissions), the rest accrues from `settledAt` at today's.
   */
  mainBuilding: { lastCollectedAt: number; since: number; settledAt: number; banked: number };
  /** The areas bought beside the plot (src/data/areas.ts). */
  areas: AreaId[];
  /** The park's traits, at most one from each of TRAIT_CHOICES (src/data/traits.ts). */
  traits: TraitId[];
  objects: PlacedObject[];
  nextId: number;
  /** Animals that left the zoo (sold), as they were when they left; keeps the family tree whole (src/game/family.ts). */
  studbook: Animal[];
  /** When the next piece of trash drops (src/game/trash.ts); null while there are no visitors or no room for it. */
  trashAt: number | null;
  /** The first steps already paid (src/game/firstSteps.ts); null once all are, or when the player skipped the list. */
  firstSteps: FirstStep[] | null;
  goals: Goals;
  /** The last birthday of the park the player has seen (src/game/birthday.ts). */
  birthdaySeen: number;
  /** The safari: `trips` waited on day `day` (safariTrips counts on from there), `made` were started so far. */
  safari: { trips: number; day: number; made: number; trip: SafariTrip | null };
}

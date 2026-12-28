import {
  ALL_AREAS,
  ALL_HABITATS,
  ALL_SHOPS,
  ALL_SPECIES,
  AREA_DEPTH,
  BIN_ID,
  BIN_RADIUS,
  BREEDING_CENTRE,
  CARE_TYPES,
  CENTRE_SLOT_KINDS,
  REPEAT_ATTRACTIVENESS,
  ENTRANCE,
  EQUIPMENT_UNLOCK_LEVEL,
  FIRST_CARE_OF_DAY_FACTOR,
  GRID_SIZE,
  HOUR_MS,
  equipmentCost,
  getDecoration,
  getHabitat,
  getPath,
  getShop,
  getSpecies,
  liveGenesOf,
  nextCentreSlot,
  type AreaDef,
  type AreaId,
  type HabitatDef,
  type ShopDef,
  type SpeciesDef,
  type StockItem,
  type TraitId,
} from '../data';
import {
  advanceTime,
  applyCommand,
  atHome,
  careStockNeed,
  connectedObjectIds,
  conversionCost,
  createNewGame,
  equipmentResale,
  freeSlots,
  geneTestFee,
  habitatNeeds,
  inCentre,
  isAdult,
  nurseryFee,
  pairFee,
  parkRules,
  perObjects,
  pendingMainBuilding,
  pendingShop,
  shopTileLimit,
  shopTilesUsed,
  stockCost,
  trackGoals,
  type Animal,
  type Command,
  type GameEvent,
  type CentreObj,
  type GameState,
  type HabitatObj,
} from '../game';

// Reference player of the design (spec "Előrehaladás"): drives the real game logic through
// applyCommand with a fixed strategy and measures active minutes and calendar hours per level.
// Pure module: no I/O, so the test and tools/simulate.ts can both import it.

/** The reference player lays dirt paths only. */
const PATH_COST = getPath('dirt').cost;

export interface SimOptions {
  days: number;
  sessions: { startHour: number; minutes: number }[];
  stepSeconds: number;
  seed: number;
  /**
   * Species the player may buy; default ALL_SPECIES, the full design content the balance and the xp table
   * (tools/simulate.ts --calibrate) are tuned for. The stress saves pass SPECIES_WITH_MODEL (src/sim/stressSave.ts).
   */
  species?: readonly SpeciesDef[];
  /**
   * How the player picks a species: 'mixed' (default, the reference) weighs a species' XP score down by
   * REPEAT_ATTRACTIVENESS for every habitat of it the zoo already has, because a repeated species brings less money;
   * 'single' looks at the XP score alone and stacks the best species (spec breeding-4: one species must not pay off).
   */
  strategy?: 'mixed' | 'single';
  /**
   * Whether the run starts like a real new game (default): the first animal arrives hungry, the first cub is quick and
   * sure, the first steps and the goals (trackGoals) pay. The xp table is measured without it (calibrationSessions): a one-time gift is no income.
   */
  headStart?: boolean;
  /** The traits the player picks for the park, each as soon as its level offers it; none by default. */
  traits?: readonly TraitId[];
}

/** A new game without the head start of SimOptions.headStart: no first steps, and an animal born in the zoo already left it. */
function withoutHeadStart(state: GameState): GameState {
  const left: Animal = {
    id: 0, speciesId: 'zebra', sex: 'f', name: '', bornAt: SIM_EPOCH, motherId: -1, fatherId: -2, adultAt: SIM_EPOCH, genes: {}, restUntil: 0, geneTested: false,
  };
  return { ...state, firstSteps: null, studbook: [left] };
}

/** A species replaces another in an upgrade only when it is worth this much more: no swapping back and forth. */
const UPGRADE_MARGIN = 1.1;

/** Three 12-minute sessions a day (8:00, 13:00, 20:00), one decision step every 30 s, 60 days. */
export const REFERENCE_PLAYER: SimOptions = {
  days: 60,
  sessions: [
    { startHour: 8, minutes: 12 },
    { startHour: 13, minutes: 12 },
    { startHour: 20, minutes: 12 },
  ],
  stepSeconds: 30,
  seed: 1,
};

/** Day 0, 00:00 UTC. All simulated times are plain arithmetic from here, independent of the machine time zone. */
export const SIM_EPOCH = Date.UTC(2026, 0, 1);

export interface LevelRecord {
  level: number;
  /** Simulated time (ms) when this level was reached. */
  reachedAt: number;
  /** Session minutes elapsed while this level was current. */
  activeMinutes: number;
  /** Wall time from reaching this level to reaching the next one. */
  calendarHours: number;
}

export interface SessionRecord {
  /** Level at the session's start. */
  level: number;
  xp: number;
  minutes: number;
  /** Active minutes spent at each level during the session (they sum to `minutes`). */
  levelMinutes: Map<number, number>;
}

export interface Milestones {
  /** Level at the moment every habitat slot of the layout was first occupied. */
  layoutFullLevel?: number;
  /** Simulated time (ms) each species was first bought. */
  firstFielded: Map<string, number>;
  /** The last species upgrade of the run: when it was done and the coins left right after it. */
  lastUpgrade?: { at: number; coins: number };
  /** Cubs born, pairings started, nursery places and gene tests used, and adults sold to make room, over the run. */
  breeding: { births: number; pairings: number; nursery: number; geneTests: number; sold: number };
  /** XP of the trash picked up at the first step of each session: what lay there from the hours the player was away. */
  trashFromClosedHours: number;
  /** Care bonuses started over the run (`careBonus` events; an extension of a running one is not counted). */
  careBonuses: number;
  /** Pieces of habitat equipment bought over the run. */
  equipped: number;
  /** The areas bought, and when (simulated ms). */
  areas: { id: AreaId; at: number }[];
}

export interface SimResult {
  /** Completed levels only; the level open at the end is not listed. */
  levels: LevelRecord[];
  /** XP earned while each level was current (key = level). */
  xpByLevel: Map<number, number>;
  /** One entry per session: the level at its start, the XP it earned, its length and its minutes at each level. */
  sessions: SessionRecord[];
  milestones: Milestones;
  /** Coins collected over the run: from shops, and from the main building (admissions). */
  collected: { shops: number; main: number };
  /** The same coins together, by the day of the run they were collected on. */
  collectedByDay: number[];
  /** What the goals (trackGoals) paid over the run; none without the head start. */
  goalRewards: { coins: number; premium: number };
  final: GameState;
}

const DAY_MS = 24 * HOUR_MS;

/** The shops' share of the coins collected over a run (SimResult.collected). */
export function shopShare(run: Pick<SimResult, 'collected'>): number {
  const { shops, main } = run.collected;
  return shops / (shops + main);
}

/** The longest a level took in a run of `days`, in days, the one still open when the run ends included. */
export function longestLevelDays({ levels }: Pick<SimResult, 'levels'>, days: number): number {
  const last = levels.at(-1);
  const openSince = last ? last.reachedAt + last.calendarHours * HOUR_MS : SIM_EPOCH;
  return Math.max(SIM_EPOCH + days * DAY_MS - openSince, ...levels.map((l) => l.calendarHours * HOUR_MS)) / DAY_MS;
}

/**
 * Days from reaching the unlock level of `species` to fielding it first (a species of level 1 counts from the start);
 * undefined when the run never fields it.
 */
export function unlockToFieldDays(run: Pick<SimResult, 'levels' | 'milestones'>, species: SpeciesDef): number | undefined {
  const unlocked = run.levels.find((l) => l.level === species.unlockLevel)?.reachedAt ?? SIM_EPOCH;
  const fielded = run.milestones.firstFielded.get(species.id);
  return fielded === undefined ? undefined : (fielded - unlocked) / DAY_MS;
}

interface Tile {
  x: number;
  y: number;
}

// Fixed layout: a horizontal path along the row above the entrance, three vertical path columns
// going up from it, 2x2 habitats on both sides of every column, shops on the entrance row next to
// the horizontal path. 6 columns x 6 rows = 36 2x2 slots: 35 habitats and, in the farthest one, the breeding centre
// (the grid has no other free 2x2 place); 14 shop slots.
const PATH_ROW = ENTRANCE.y - 1;
const PATH_COLUMNS = [ENTRANCE.x, ENTRANCE.x - 5, ENTRANCE.x + 5];
const HABITAT_ROWS = [11, 9, 7, 5, 3, 1];

interface HabitatSlot extends Tile {
  column: number;
  /** The tile of the path along the back area (hilltop) the slot needs; the column's path goes up to it. */
  back?: number;
}

/** Nearest rows first, then the central column, left before right: paths grow outward from the entrance. */
const HABITAT_SLOTS: readonly HabitatSlot[] = HABITAT_ROWS.flatMap((y) =>
  PATH_COLUMNS.flatMap((column) => [
    { x: column - 2, y, column },
    { x: column + 1, y, column },
  ]),
);
/** The farthest slot holds the breeding centre; the habitats take the others. */
const CENTRE_SLOT = HABITAT_SLOTS.at(-1) as HabitatSlot;
const PLOT_SLOTS = HABITAT_SLOTS.slice(0, -1);
/**
 * The slots in each area once it is bought, nearest the entrance first: five a side, on the outer two rows, with a path
 * along the plot's edge. Two more would fit, but a player keeps some room for decorations there.
 */
const AREA_SLOTS: Readonly<Record<AreaId, readonly HabitatSlot[]>> = {
  brook: [12, 10, 6, 4, 0].map((y) => ({ x: -AREA_DEPTH, y, column: -1 })),
  oldForest: [12, 10, 6, 4, 0].map((y) => ({ x: GRID_SIZE + 1, y, column: GRID_SIZE })),
  hilltop: [
    { x: 6, back: 7 },
    { x: 4, back: 5 },
    { x: 10, back: 10 },
    { x: 12, back: 12 },
    { x: 0, back: 1 },
  ].map((s) => ({ ...s, y: -AREA_DEPTH, column: ENTRANCE.x })),
};
interface ShopSlot extends Tile {
  path: readonly Tile[];
}
const PLOT_SHOP_SLOTS: readonly ShopSlot[] = Array.from({ length: GRID_SIZE }, (_, x) => ({ x, y: ENTRANCE.y, path: rowPath(x) }))
  .filter((t) => t.x !== ENTRANCE.x)
  .sort((a, b) => Math.abs(a.x - ENTRANCE.x) - Math.abs(b.x - ENTRANCE.x) || a.x - b.x);
/** AREA_SHOP_TILES slots in each area, at the two ends of its path. */
const AREA_SHOP_SLOTS: Readonly<Record<AreaId, readonly ShopSlot[]>> = {
  brook: [
    { x: -1, y: ENTRANCE.y, path: rowPath(-1) },
    { x: -1, y: 0, path: habitatPath(AREA_SLOTS.brook.at(-1)!) },
  ],
  oldForest: [
    { x: GRID_SIZE, y: ENTRANCE.y, path: rowPath(GRID_SIZE) },
    { x: GRID_SIZE, y: 0, path: habitatPath(AREA_SLOTS.oldForest.at(-1)!) },
  ],
  hilltop: [
    { x: 0, y: -1, path: habitatPath(AREA_SLOTS.hilltop.at(-1)!) },
    { x: 13, y: -1, path: habitatPath(AREA_SLOTS.hilltop.at(-2)!) },
  ],
};

/** Path tiles along the horizontal row from the entrance column to x (inclusive). */
function rowPath(x: number): Tile[] {
  const tiles: Tile[] = [];
  const step = x >= ENTRANCE.x ? 1 : -1;
  for (let px = ENTRANCE.x; px !== x + step; px += step) tiles.push({ x: px, y: PATH_ROW });
  return tiles;
}

/** Path a habitat slot needs: the row to its column, then the column up to the slot's lower row (a habitat spans y and y+1), or to the back area's row and along it. */
function habitatPath(slot: HabitatSlot): Tile[] {
  const tiles = rowPath(slot.column);
  const top = slot.back === undefined ? slot.y + 1 : -1;
  for (let y = PATH_ROW - 1; y >= top; y--) tiles.push({ x: slot.column, y });
  if (slot.back !== undefined) {
    const step = Math.sign(slot.back - slot.column);
    for (let x = slot.column; x !== slot.back; ) tiles.push({ x: (x += step), y: top });
  }
  return tiles;
}

function bestUnlocked<T extends { unlockLevel: number }>(list: readonly T[], level: number, score: (d: T) => number): T | undefined {
  let best: T | undefined;
  for (const d of list) if (d.unlockLevel <= level && (!best || score(d) > score(best))) best = d;
  return best;
}

/** Wall-clock gaps between the end of one session and the start of the next, over a day; the last one leads to the day's first session. */
function sessionGapsMs(opts: SimOptions): number[] {
  const starts = opts.sessions.map((s) => ({ start: s.startHour * HOUR_MS, end: s.startHour * HOUR_MS + s.minutes * 60_000 }));
  starts.sort((a, b) => a.start - b.start);
  return starts.map((s, i) => {
    const next = starts[(i + 1) % starts.length] as { start: number };
    return (next.start - s.end + DAY_MS) % DAY_MS || DAY_MS;
  });
}

/**
 * Expected XP per active minute of a full habitat of the species for this session pattern: every
 * meter pays its drained share at the start of a session (min(1, gap / drain), averaged over the
 * gaps, the day's first session at FIRST_CARE_OF_DAY_FACTOR) and then refills continuously during the session (minutes / drain).
 */
function habitatXpPerActiveMinute(s: SpeciesDef, opts: SimOptions): number {
  const gaps = sessionGapsMs(opts);
  const minutes = opts.sessions.reduce((sum, x) => sum + x.minutes, 0) / opts.sessions.length;
  let perAnimal = 0;
  for (const care of CARE_TYPES) {
    const drain = s.drainMs[care];
    const burst = gaps.reduce((sum, g, i) => sum + Math.min(1, g / drain) * (i === gaps.length - 1 ? FIRST_CARE_OF_DAY_FACTOR : 1), 0) / gaps.length;
    perAnimal += s.xp[care] * (burst + (minutes * 60_000) / drain);
  }
  return (perAnimal * s.maxAdults) / minutes;
}

const habitatScore = (h: HabitatDef): number => h.attractiveness;
const shopScore = (s: ShopDef): number => s.earn / s.periodMs;
/** Coins a shop earns in an hour. */
const shopHourly = (s: ShopDef): number => (s.earn / s.periodMs) * HOUR_MS;
/**
 * A swap of a shop for a newer one must earn its net price (price minus the old one's resale) back within this many hours.
 * The price is SHOP_PAYBACK_HOURS (5) of the shop's hourly income and the resale RESALE_RATE (0.2) of it, one hour, so the
 * rule holds when new >= 47/43 (about 1.09) times old. From level 19 a one-tile type opens every 6 levels, at least
 * 1.02^6 (about 1.13) times the one before, so every next type is worth the swap; at 24 hours it took 1.21 times.
 */
export const SHOP_SWAP_PAYBACK_HOURS = 48;

const habitatsOf = perObjects((objects) => objects.filter((o): o is HabitatObj => o.kind === 'habitat'));

/** The habitats of each species, by their ids. */
const homesOf = perObjects((objects) => {
  const homes = new Map<string, Set<number>>();
  for (const o of objects) {
    const species = o.kind === 'habitat' ? o.animals[0]?.speciesId : undefined;
    if (species !== undefined) homes.set(species, (homes.get(species) ?? new Set()).add(o.id));
  }
  return homes;
});

/** The habitat whose animals are worth the least. */
interface Worst {
  h: HabitatObj;
  score: number;
}

class Player {
  state: GameState;
  layoutFull = false;
  /** Pieces of equipment bought. */
  equipped = 0;
  /** Every species that ever lived in the zoo. */
  private readonly had = new Set<string>();
  readonly areas: { id: AreaId; at: number }[] = [];
  lastUpgrade: { at: number; coins: number } | undefined;
  /** The breeding commands that went through (births are counted from the `born` events, in simulateDetailed). */
  readonly breeding = { births: 0, pairings: 0, nursery: 0, geneTests: 0, sold: 0 };
  private readonly onEvents: (events: GameEvent[], now: number) => void;
  private readonly speciesScore: (s: SpeciesDef) => number;
  /** SimOptions.headStart: without it the goals pay nothing either. */
  private readonly withGoals: boolean;
  private readonly species: readonly SpeciesDef[];
  private readonly traits: readonly TraitId[];
  /** REPEAT_ATTRACTIVENESS for the mixed strategy, 1 for the single one. */
  private readonly repeatFactor: number;
  /** Saves up for the next species (#37); the `single` player stacks the best species instead and does not. */
  private readonly savesUp: boolean;

  constructor(state: GameState, opts: SimOptions, onEvents: (events: GameEvent[], now: number) => void) {
    this.withGoals = opts.headStart !== false;
    // This player lays bins only, so the decoration goal would hold up the goals after it for ever.
    this.state = { ...state, goals: { ...state.goals, opening: state.goals.opening.filter((g) => g !== 'decor') } };
    this.onEvents = onEvents;
    this.repeatFactor = opts.strategy === 'single' ? 1 : REPEAT_ATTRACTIVENESS;
    this.savesUp = opts.strategy !== 'single';
    this.species = opts.species ?? ALL_SPECIES;
    this.traits = opts.traits ?? [];
    const scores = new Map(this.species.map((s) => [s.id, habitatXpPerActiveMinute(s, opts)]));
    this.speciesScore = (s) => scores.get(s.id) as number;
  }

  private run(cmd: Command, now: number): boolean {
    const r = applyCommand(this.state, cmd, now);
    if (!r.ok) return false;
    this.state = r.state;
    this.report(r.events, now);
    return true;
  }

  /** Counts `events` toward the goals, as the game store does after every command and tick, and passes them on. */
  private report(events: GameEvent[], now: number): void {
    const goals = this.withGoals ? trackGoals(this.state, events, now) : { state: this.state, events: [] };
    this.state = goals.state;
    this.onEvents([...events, ...goals.events], now);
  }

  step(now: number): void {
    for (const h of this.habitats()) if (h.animals[0]) this.had.add(h.animals[0].speciesId);
    // Births, pairing and centre job ends and the trash since the last step, as the game does on every tick.
    const passed = advanceTime(this.state, now);
    this.state = passed.state;
    this.report(passed.events, now);
    // One too early or picked already is refused.
    for (const trait of this.traits) this.run({ type: 'pickTrait', trait }, now);
    this.collectAll(now);
    this.cleanAll(now);
    this.careAll(now);
    this.breed(now);
    this.fillHabitats(now);
    this.convertHabitats(now);
    this.equipHabitats(now);
    this.buildHabitat(now);
    this.buyArea(now);
    this.upgradeHabitats(now);
    this.buildShop(now);
    this.swapShop(now);
  }

  private collectAll(now: number): void {
    if (pendingMainBuilding(this.state, now) > 0) this.run({ type: 'collect', target: 'main' }, now);
    const connected = connectedObjectIds(this.state);
    for (const o of this.state.objects) {
      if (o.kind === 'shop' && pendingShop(o, connected.has(o.id), now, parkRules(this.state)) > 0) {
        this.run({ type: 'collect', target: o.id }, now);
      }
    }
  }

  /**
   * Picks up the trash on every path tile and empties every bin with something in it. Cleaning clears the next piece's
   * time (cleanTrash); the game schedules it again right after the command (gameStore dispatch runs advanceTime), so the
   * player does too, or a clean in a session's last step would leave the whole absence without trash.
   */
  private cleanAll(now: number): void {
    for (const o of this.state.objects) {
      if (o.kind === 'path' && o.trash > 0) this.run({ type: 'cleanTrash', pathId: o.id }, now);
      else if (o.kind === 'decor' && o.defId === BIN_ID && o.fill > 0) this.run({ type: 'emptyBin', binId: o.id }, now);
    }
    const passed = advanceTime(this.state, now);
    this.state = passed.state;
    this.report(passed.events, now);
  }

  /**
   * Puts a bin on the first of the freshly laid path tiles `fresh` when the bin is unlocked and affordable and no bin
   * stands within BIN_RADIUS of that tile.
   */
  private placeBin(fresh: readonly Tile[], now: number): void {
    const first = fresh[0];
    const bin = getDecoration(BIN_ID);
    if (!first || this.state.level < bin.unlockLevel || this.state.coins < bin.cost) return;
    const near = this.state.objects.some(
      (o) => o.kind === 'decor' && o.defId === BIN_ID && Math.max(Math.abs(o.x - first.x), Math.abs(o.y - first.y)) <= BIN_RADIUS,
    );
    if (!near) this.run({ type: 'place', kind: 'decor', defId: BIN_ID, x: first.x, y: first.y }, now);
  }

  /**
   * Breeding (spec: the simulated player breeds too): builds the breeding centre in CENTRE_SLOT and buys its places when
   * they cost at most half the coins; in a full habitat sells the youngest adult of the sex it has more of, so the next
   * cub has room; pairs a free adult male and female wherever a cub has room; sends every cub to a free nursery place;
   * gene-tests the adults of a species with a colour variant in play.
   */
  private breed(now: number): void {
    // Pairings, nursery and gene tests spend only what is left over the savings for the next species (reserve). The
    // centre and its places are a one-off investment like a habitat and do not wait, nor do stock and care.
    const reserve = this.reserve();
    const canSpend = (cost: number): boolean => this.state.coins - reserve >= cost;
    let centre = this.state.objects.find((o): o is CentreObj => o.kind === 'centre');
    if (!centre && this.state.level >= BREEDING_CENTRE.unlockLevel && this.state.coins >= 2 * BREEDING_CENTRE.cost) {
      this.run({ type: 'place', kind: 'centre', defId: BREEDING_CENTRE.id, x: CENTRE_SLOT.x, y: CENTRE_SLOT.y }, now);
      centre = this.state.objects.find((o): o is CentreObj => o.kind === 'centre');
    }
    for (const kind of CENTRE_SLOT_KINDS) {
      const current = this.state.objects.find((o): o is CentreObj => o.kind === 'centre');
      const next = current && nextCentreSlot(current.slots, kind);
      if (current && next && next.unlockLevel <= this.state.level && this.state.coins >= 2 * next.cost) {
        this.run({ type: 'buyCentreSlot', centreId: current.id, kind }, now);
      }
    }
    for (const h of this.habitats()) {
      const first = h.animals[0];
      if (!first) continue;
      const s = getSpecies(first.speciesId);
      if (!h.pairing && freeSlots(h, s) <= 0) this.makeRoom(h, now);
      const free = (sex: 'm' | 'f') => h.animals.filter((a) => a.sex === sex && isAdult(a, now) && a.restUntil <= now);
      // One try a step: the first free male and female; startPairing itself refuses a pair too closely related.
      const [male] = free('m');
      const [female] = free('f');
      if (!h.pairing && male && female && freeSlots(h, s) > 0 && canSpend(pairFee(s))) {
        if (this.run({ type: 'startPairing', habitatId: h.id, maleId: male.id, femaleId: female.id }, now)) this.breeding.pairings++;
      }
      if (!centre) continue;
      for (const a of this.habitat(h.id).animals) {
        if (inCentre(this.state, a.id)) continue;
        if (!isAdult(a, now)) {
          if (canSpend(nurseryFee(s)) && this.run({ type: 'startNursery', habitatId: h.id, animalId: a.id }, now)) this.breeding.nursery++;
        } else if (!a.geneTested && liveGenesOf(s.id).length > 0) {
          if (canSpend(geneTestFee(s, parkRules(this.state))) && this.run({ type: 'startGeneTest', habitatId: h.id, animalId: a.id }, now)) this.breeding.geneTests++;
        }
      }
    }
  }

  /** Sells the youngest adult of the sex the habitat has more of (males on a tie), keeping one of each sex. */
  private makeRoom(h: HabitatObj, now: number): void {
    const adults = (sex: 'm' | 'f') => h.animals.filter((a) => a.sex === sex && isAdult(a, now) && !inCentre(this.state, a.id));
    const [males, females] = [adults('m'), adults('f')];
    const pool = males.length >= females.length ? males : females;
    if (pool.length < 2) return;
    const youngest = pool.reduce((y, a) => (a.bornAt > y.bornAt ? a : y));
    if (this.run({ type: 'sellAnimal', habitatId: h.id, animalId: youngest.id }, now)) this.breeding.sold++;
  }

  private habitats(): readonly HabitatObj[] {
    return habitatsOf(this.state);
  }

  private habitat(id: number): HabitatObj {
    return this.state.objects.find((o) => o.id === id) as HabitatObj;
  }

  private ensureStock(item: StockItem, need: number, now: number): void {
    const missing = need - this.state.stock[item];
    if (missing <= 0) return;
    if (this.state.coins < stockCost(item, missing)) return;
    this.run({ type: 'buyStock', item, amount: missing }, now);
  }

  private careAll(now: number): void {
    for (const h of this.habitats()) {
      const first = h.animals[0];
      if (!first) continue;
      const species = getSpecies(first.speciesId);
      const needs = habitatNeeds(h, now);
      for (const care of CARE_TYPES) {
        // The game decides whether the care is due (CARE_MIN_EMPTINESS); a refused command costs nothing.
        if (needs[care] <= 0) continue;
        const need = careStockNeed(species, h.animals.length, care, needs[care]);
        if (need) this.ensureStock(need.item, need.units, now);
        this.run({ type: 'care', habitatId: h.id, care }, now);
      }
    }
  }

  private bestSpecies(): SpeciesDef | undefined {
    return bestUnlocked(this.species, this.state.level, (s) => this.worth(s));
  }

  /**
   * What one more habitat of `s` is worth to this player: its XP score, weighed down by repeatFactor for every habitat
   * of `s` the zoo already has (`except`: a habitat left out of the count, the one being upgraded).
   */
  private worth(s: SpeciesDef, except?: number): number {
    const homes = homesOf(this.state).get(s.id);
    const count = homes ? homes.size - (except !== undefined && homes.has(except) ? 1 : 0) : 0;
    return this.speciesScore(s) * this.repeatFactor ** count;
  }

  /**
   * Buys animals of the species into the habitat, a male and a female at a time (one when a single slot is left), up to
   * one place short of full: that place is for a cub (breed).
   */
  private fill(habitatId: number, s: SpeciesDef, now: number, keep = 0): void {
    for (;;) {
      const free = s.maxAdults - 1 - this.habitat(habitatId).animals.length;
      if (free <= 0) return;
      const batch = Math.min(2, free);
      if (this.state.coins - keep < s.cost * batch) return;
      if (!this.run({ type: 'buyAnimal', habitatId, speciesId: s.id, sex: 'm' }, now)) return;
      if (batch === 2 && !this.run({ type: 'buyAnimal', habitatId, speciesId: s.id, sex: 'f' }, now)) return;
    }
  }

  /**
   * Tops existing habitats up with their own species, from the coins over the reserve (an empty one with the best
   * unlocked species, from all of them).
   */
  private fillHabitats(now: number): void {
    const reserve = this.reserve();
    for (const h of this.habitats()) {
      const s = h.animals[0] ? getSpecies(h.animals[0].speciesId) : this.bestSpecies();
      if (s) this.fill(h.id, s, now, h.animals[0] ? reserve : 0);
    }
  }

  /** Turns every habitat into the type its species is at home in, from the coins over the reserve. */
  private convertHabitats(now: number): void {
    const reserve = this.reserve();
    for (const h of this.habitats()) {
      const first = h.animals[0];
      if (!first || atHome(h)) continue;
      const to = getSpecies(first.speciesId).habitat;
      if (this.state.coins - reserve >= conversionCost(h, getHabitat(to))) this.run({ type: 'convertHabitat', habitatId: h.id, to }, now);
    }
  }

  /** Puts the favourite equipment of the species living there into every habitat, from the coins over the reserve. */
  private equipHabitats(now: number): void {
    if (this.state.level < EQUIPMENT_UNLOCK_LEVEL) return;
    const reserve = this.reserve();
    for (const h of this.habitats()) {
      const first = h.animals[0];
      if (!first) continue;
      const s = getSpecies(first.speciesId);
      if (h.equipment?.kind === s.favourite) continue;
      const price = equipmentCost(getHabitat(h.defId), s) - equipmentResale(h);
      if (this.state.coins - reserve >= price && this.run({ type: 'equip', habitatId: h.id, equipment: s.favourite }, now)) this.equipped++;
    }
  }

  private hasObjectAt(x: number, y: number): boolean {
    return this.state.objects.some((o) => o.x === x && o.y === y);
  }

  private missing(tiles: readonly Tile[]): Tile[] {
    return tiles.filter((t) => !this.hasObjectAt(t.x, t.y));
  }

  /** The next slot without a habitat, on the plot first, then in the areas in the order they were bought. */
  private freeSlot(): HabitatSlot | undefined {
    return [...PLOT_SLOTS, ...this.state.areas.flatMap((id) => AREA_SLOTS[id])].find((p) => !this.hasObjectAt(p.x, p.y));
  }

  /** The first unlocked area not bought yet, once every slot is taken. */
  private openArea(): AreaDef | undefined {
    if (!this.layoutFull) return undefined;
    return ALL_AREAS.find((a) => a.unlockLevel <= this.state.level && !this.state.areas.includes(a.id));
  }

  /** The area the player saves up for: openArea, after a species it never had (savingFor). */
  private nextArea(): AreaDef | undefined {
    return this.savingFor() ? undefined : this.openArea();
  }

  private buyArea(now: number): void {
    const next = this.nextArea();
    if (!next || !this.run({ type: 'buyArea', area: next.id }, now)) return;
    this.layoutFull = false;
    this.areas.push({ id: next.id, at: now });
  }

  /**
   * Places a habitat in the next free slot with the best species whose first pair is affordable
   * (together with the path and the cheapest unlocked habitat), in the type
   * the species is at home in, or the most attractive unlocked one the rest of the coins pay for.
   */
  private buildHabitat(now: number): void {
    const slot = this.freeSlot();
    if (!slot) {
      this.layoutFull = true;
      return;
    }
    const level = this.state.level;
    const habitats = ALL_HABITATS.filter((h) => h.unlockLevel <= level);
    const paths = this.missing(habitatPath(slot));
    const only = this.savingFor();
    const species = this.species
      .filter((s) => (!only || s === only) && s.unlockLevel <= level && this.state.coins >= (this.newHabitatCost(s) ?? Infinity))
      .reduce<SpeciesDef | undefined>((a, b) => (!a || this.worth(b) > this.worth(a) ? b : a), undefined);
    if (!species) return;
    const budget = this.state.coins - paths.length * PATH_COST - 2 * species.cost;
    const home = getHabitat(species.habitat);
    const def = home.cost <= budget ? home : bestUnlocked(
      habitats.filter((h) => h.cost <= budget),
      level,
      habitatScore,
    );
    if (!def) return;
    for (const p of paths) this.run({ type: 'place', kind: 'path', x: p.x, y: p.y }, now);
    const id = this.state.nextId;
    if (!this.run({ type: 'place', kind: 'habitat', defId: def.id, x: slot.x, y: slot.y }, now)) return;
    this.placeBin(paths, now);
    if (!this.freeSlot()) this.layoutFull = true;
    this.fill(id, species, now);
  }

  /**
   * Coins to place a habitat of `s` in the next free slot: its missing path, the cheapest unlocked habitat and the first
   * pair (buildHabitat). Undefined when every slot is taken.
   */
  private newHabitatCost(s: SpeciesDef): number | undefined {
    const slot = this.freeSlot();
    if (!slot) return undefined;
    const cheapest = Math.min(...ALL_HABITATS.filter((h) => h.unlockLevel <= this.state.level).map((h) => h.cost));
    return this.missing(habitatPath(slot)).length * PATH_COST + cheapest + 2 * s.cost;
  }

  /**
   * The habitat an upgrade would empty: the one whose species is worth least, among those that can be sold now (an
   * animal in a pairing or in the breeding centre cannot be). Only once the layout is full.
   */
  private worstHabitat(): Worst | undefined {
    if (!this.layoutFull) return undefined;
    // Asked again for every species it could be swapped to; a state is never changed in place, so the answer stays.
    if (this.worstOf?.state !== this.state) this.worstOf = { state: this.state, worst: this.findWorstHabitat() };
    return this.worstOf.worst;
  }

  private worstOf: { state: GameState; worst: Worst | undefined } | undefined;

  private findWorstHabitat(): Worst | undefined {
    let worst: Worst | undefined;
    for (const h of this.habitats()) {
      if (h.pairing || h.animals.some((a) => inCentre(this.state, a.id))) continue;
      const first = h.animals[0];
      const score = first ? this.worth(getSpecies(first.speciesId), h.id) : 0;
      if (!worst || score < worst.score) worst = { h, score };
    }
    return worst;
  }

  /**
   * Coins to swap the worst habitat (worstHabitat) to `s`: the first pair less the resale of the animals sold. Undefined
   * when there is no such habitat or `s` is not worth UPGRADE_MARGIN times as much as what lives there.
   */
  private upgradeCost(s: SpeciesDef): number | undefined {
    const worst = this.worstHabitat();
    if (!worst || this.worth(s, worst.h.id) <= worst.score * UPGRADE_MARGIN) return undefined;
    const resale = worst.h.animals.reduce((sum, a) => sum + getSpecies(a.speciesId).resale, 0);
    return 2 * s.cost - resale;
  }

  /**
   * The species the player saves up for (#37): the unlocked one worth most among those no habitat holds now, when it can
   * be placed in a free slot or, once the layout is full, is worth an upgrade. While there is one, the player builds and
   * upgrades to nothing else, and breeding and top-ups spend only the coins over its price (reserve). Undefined for the
   * `single` player and when there is nothing to save for.
   */
  private savingFor(): SpeciesDef | undefined {
    if (!this.savesUp) return undefined;
    const fielded = new Set(this.habitats().flatMap((h) => (h.animals[0] ? [h.animals[0].speciesId] : [])));
    const target = this.species
      .filter((s) => s.unlockLevel <= this.state.level && !fielded.has(s.id))
      .reduce<SpeciesDef | undefined>((a, b) => (!a || this.worth(b) > this.worth(a) ? b : a), undefined);
    // Bringing back a species swapped out before waits for an area that is open: its slots are worth more than the swap.
    if (target && this.had.has(target.id) && this.openArea()) return undefined;
    return target && (this.newHabitatCost(target) ?? this.upgradeCost(target)) !== undefined ? target : undefined;
  }

  /** Coins kept back for savingFor: its price in a free slot (newHabitatCost) or as an upgrade (upgradeCost); else the next area's (nextArea). */
  private reserve(): number {
    const target = this.savingFor();
    if (!target) return this.nextArea()?.cost ?? 0;
    return Math.max(0, this.newHabitatCost(target) ?? this.upgradeCost(target) ?? 0);
  }

  /**
   * Once every slot is taken, repeatedly: sells the animals of the habitat whose species is worth least (worth: the
   * XP score weighed down by the repeat factor) and refills it with the best affordable unlocked species worth more
   * than UPGRADE_MARGIN times as much. Waits until at least the first pair is affordable after the resale, and while it
   * saves up for an area (nextArea), whose new habitats bring more than a swap.
   */
  private upgradeHabitats(now: number): void {
    while (this.upgradeOne(now));
  }

  private upgradeOne(now: number): boolean {
    if (this.nextArea()) return false;
    const worst = this.worstHabitat();
    if (!worst) return false;
    const { h } = worst;
    const only = this.savingFor();
    const target = this.species.filter(
      (s) => (!only || s === only) && s.unlockLevel <= this.state.level && this.state.coins >= (this.upgradeCost(s) ?? Infinity),
    ).reduce<SpeciesDef | undefined>((a, b) => (!a || this.worth(b, h.id) > this.worth(a, h.id) ? b : a), undefined);
    if (!target) return false;
    for (const a of h.animals) this.run({ type: 'sellAnimal', habitatId: h.id, animalId: a.id }, now);
    // Not emptied (a sale was refused): no upgrade, or the loop in upgradeHabitats would retry it forever.
    if (this.habitat(h.id).animals.length > 0) return false;
    this.fill(h.id, target, now);
    this.lastUpgrade = { at: now, coins: this.state.coins };
    return true;
  }

  private buildShop(now: number): void {
    const slot = [...PLOT_SHOP_SLOTS, ...this.state.areas.flatMap((id) => AREA_SHOP_SLOTS[id])].find((p) => !this.hasObjectAt(p.x, p.y));
    // The shop slots are single tiles, so the player builds the one-tile shops only.
    const def = bestUnlocked(ALL_SHOPS.filter((s) => s.size === 1), this.state.level, shopScore);
    if (!slot || !def) return;
    // The game refuses a shop over the level's shop tile limit (shopLimit); the paths to it would be laid for nothing.
    if (shopTilesUsed(this.state) + def.size ** 2 > shopTileLimit(this.state)) return;
    const paths = this.missing(slot.path);
    if (this.state.coins < def.cost + paths.length * PATH_COST) return;
    for (const p of paths) this.run({ type: 'place', kind: 'path', x: p.x, y: p.y }, now);
    if (this.run({ type: 'place', kind: 'shop', defId: def.id, x: slot.x, y: slot.y }, now)) this.placeBin(paths, now);
  }

  /**
   * Swaps the one-tile shop with the lowest hourly income for the best unlocked one-tile type when the net price (its cost
   * minus the old shop's resale) pays back within SHOP_SWAP_PAYBACK_HOURS of the extra income and the coins cover it. Not
   * while the player saves up for a species or an area (savingFor, nextArea): the swap would delay it. One swap per step. The old shop is
   * collected first, because selling it loses what it has not paid out. The new shop stands on the same tile, which the
   * path and bin of buildShop already serve.
   */
  private swapShop(now: number): void {
    if (this.savingFor() || this.nextArea()) return;
    const best = bestUnlocked(ALL_SHOPS.filter((s) => s.size === 1), this.state.level, shopScore);
    if (!best) return;
    let weakest: { id: number; x: number; y: number; def: ShopDef } | undefined;
    for (const o of this.state.objects) {
      if (o.kind !== 'shop') continue;
      const def = getShop(o.defId);
      if (def.size !== 1) continue;
      if (!weakest || shopHourly(def) < shopHourly(weakest.def)) weakest = { id: o.id, x: o.x, y: o.y, def };
    }
    if (!weakest || shopScore(best) <= shopScore(weakest.def)) return;
    const net = best.cost - weakest.def.resale;
    if (net > (shopHourly(best) - shopHourly(weakest.def)) * SHOP_SWAP_PAYBACK_HOURS || this.state.coins < net) return;
    this.run({ type: 'collect', target: weakest.id }, now);
    if (!this.run({ type: 'sell', id: weakest.id }, now)) return;
    this.run({ type: 'place', kind: 'shop', defId: best.id, x: weakest.x, y: weakest.y }, now);
  }
}

export function simulateDetailed(opts: SimOptions): SimResult {
  const reached = new Map<number, number>([[1, SIM_EPOCH]]);
  const active = new Map<number, number>();
  const xpByLevel = new Map<number, number>();
  const add = (m: Map<number, number>, k: number, v: number): void => void m.set(k, (m.get(k) ?? 0) + v);

  const sessions: SessionRecord[] = [];
  const milestones: Milestones = {
    firstFielded: new Map(),
    breeding: { births: 0, pairings: 0, nursery: 0, geneTests: 0, sold: 0 },
    trashFromClosedHours: 0,
    careBonuses: 0,
    equipped: 0,
    areas: [],
  };
  let firstStep = false;
  let level = 1;
  let sessionXp = 0;
  const collected = { shops: 0, main: 0 };
  const collectedByDay = Array.from({ length: opts.days }, () => 0);
  const goalRewards = { coins: 0, premium: 0 };
  const start = createNewGame(SIM_EPOCH, 'sim', opts.seed);
  const player = new Player(opts.headStart === false ? withoutHeadStart(start) : start, opts, (events, now) => {
    for (const e of events) {
      if (e.type === 'collected') {
        collected[e.target === 'main' ? 'main' : 'shops'] += e.coins;
        collectedByDay[Math.floor((now - SIM_EPOCH) / DAY_MS)]! += e.coins;
      }
      if (e.type === 'goalDone') {
        goalRewards.coins += e.coins;
        goalRewards.premium += e.premium;
      }
      if (e.type === 'born') milestones.breeding.births++;
      if (e.type === 'careBonus') milestones.careBonuses++;
      if (e.type === 'cleaned' && firstStep) milestones.trashFromClosedHours += e.xp;
      if (e.type === 'xpGained' || e.type === 'cleaned' || e.type === 'born') {
        const amount = e.type === 'xpGained' ? e.amount : e.xp;
        add(xpByLevel, level, amount);
        sessionXp += amount;
      }
      if (e.type === 'levelUp') {
        level = e.level;
        reached.set(e.level, now);
      }
    }
  });

  const stepMs = opts.stepSeconds * 1000;
  for (let day = 0; day < opts.days; day++) {
    for (const s of opts.sessions) {
      const start = SIM_EPOCH + day * DAY_MS + s.startHour * HOUR_MS;
      const end = start + s.minutes * 60_000;
      const startLevel = player.state.level;
      const levelMinutes = new Map<number, number>();
      sessionXp = 0;
      for (let t = start; t < end; t += stepMs) {
        firstStep = t === start;
        player.step(t);
        if (player.layoutFull && milestones.layoutFullLevel === undefined) milestones.layoutFullLevel = player.state.level;
        for (const o of player.state.objects) {
          if (o.kind !== 'habitat') continue;
          for (const a of o.animals) if (!milestones.firstFielded.has(a.speciesId)) milestones.firstFielded.set(a.speciesId, t);
        }
        // The step's time slice belongs to the level current after acting (a partial last step is prorated).
        add(active, player.state.level, Math.min(stepMs, end - t) / 60_000);
        add(levelMinutes, player.state.level, Math.min(stepMs, end - t) / 60_000);
      }
      sessions.push({ level: startLevel, xp: sessionXp, minutes: s.minutes, levelMinutes });
    }
  }
  milestones.lastUpgrade = player.lastUpgrade;
  milestones.equipped = player.equipped;
  milestones.areas = player.areas;
  milestones.breeding = { ...player.breeding, births: milestones.breeding.births };

  const levels: LevelRecord[] = [];
  for (let l = 1; reached.has(l + 1); l++) {
    const at = reached.get(l) as number;
    levels.push({
      level: l,
      reachedAt: at,
      activeMinutes: active.get(l) ?? 0,
      calendarHours: ((reached.get(l + 1) as number) - at) / HOUR_MS,
    });
  }
  return { levels, xpByLevel, sessions, milestones, collected, collectedByDay, goalRewards, final: player.state };
}

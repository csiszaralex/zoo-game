import { ALL_SHOPS, ALL_STOCK, ENTRANCE, EQUIPMENT_KINDS, GRID_SIZE, SPECIES_WITH_MODEL, getHabitat, getSpecies, type EquipmentKind } from '../data';
import { applyCommand, createNewGame, type Command, type GameState } from '../game';
import { REFERENCE_PLAYER, simulateDetailed } from './referencePlayer';

// Stress-test saves for the fps measurement: zoos built through the real game logic (applyCommand), so the
// result is valid by construction. Every animal in them has a model (SPECIES_WITH_MODEL), so the scene draws
// all of them. Pure module: tools/stressSave.ts writes them to a file.

export const STRESS_HABITATS = 30;
export const STRESS_ANIMALS_PER_HABITAT = 4;
/**
 * Fixed species and habitat lists, so the fps baseline keeps the same content when unlock levels are
 * recalibrated. All four species have a model and take STRESS_ANIMALS_PER_HABITAT adults.
 */
export const STRESS_SPECIES: readonly string[] = ['zebra', 'donkey', 'alpaca', 'deer'];
const STRESS_HABITAT_TYPES: readonly string[] = ['meadow', 'forest', 'rocky'];
/** High enough that every habitat, shop and species of the fixed baseline save is unlocked. */
const STRESS_LEVEL = 10;
/** The mixed save has STRESS_HABITATS habitats and exactly this many animals in them. */
export const MIXED_ANIMALS = 120;
/** The full save: as many habitats as the reference player's layout holds, every one filled to its head count. */
export const FULL_HABITATS = 35;
/** The full save takes this many of the model species with the largest head count, one after the other. */
const FULL_SPECIES = 4;
/** The mixed save uses at least this many distinct species. */
const MIXED_MIN_SPECIES = 20;
/** Enough coins for everything; the remainder stays in the save. */
const STRESS_COINS = 1_000_000_000;
/** Every fifth row, starting at row 2, is a path row; the two-row habitat bands sit above and below it. */
const ROW_PERIOD = 5;
const PATH_ROW_OFFSET = 2;

export interface StressCounts {
  habitats: number;
  animals: number;
  paths: number;
  shops: number;
}

/** One habitat of a stress save: its type, the species living in it and how many of them, and its equipment if any. */
interface HabitatPlan {
  habitatId: string;
  speciesId: string;
  animals: number;
  equipment?: EquipmentKind;
}

function tryRun(state: GameState, cmd: Command, now: number): GameState | null {
  const r = applyCommand(state, cmd, now);
  return r.ok ? r.state : null;
}

const isPathRow = (y: number): boolean => y % ROW_PERIOD === PATH_ROW_OFFSET;

/**
 * Layout: a path column above the entrance, horizontal path rows crossing it, two-tile habitats touching a
 * path row above or below, and a shop at both ends of every path row. Candidates that do not fit are
 * skipped, so on a different grid it places as many as it can (counts tell how many). It places up to `count`
 * habitats; `plan(i)` says what the i-th holds; `level` must unlock everything the plan and the shops use.
 */
function buildLayout(
  now: number,
  playerId: string,
  seed: number,
  level: number,
  habitatTypes: readonly string[],
  plan: (index: number) => HabitatPlan | undefined,
  count = STRESS_HABITATS,
): { state: GameState; counts: StressCounts } {
  let state: GameState = { ...createNewGame(now, playerId, seed), level, coins: STRESS_COINS };
  const run = (cmd: Command): boolean => {
    const next = tryRun(state, cmd, now);
    if (next) state = next;
    return next !== null;
  };

  for (let y = 0; y < ENTRANCE.y; y++) {
    if (isPathRow(y)) for (let x = 1; x < GRID_SIZE - 1; x++) run({ type: 'place', kind: 'path', x, y });
    else run({ type: 'place', kind: 'path', x: ENTRANCE.x, y });
  }

  // Every slot is as large as the largest habitat, so any of them fits any slot.
  const size = Math.max(...habitatTypes.map((id) => getHabitat(id).size));

  // Habitat bands start right below or right after a path row; bottom-up, so the bands nearest the entrance fill first.
  const bandRows: number[] = [];
  for (let y = GRID_SIZE - size; y >= 0; y--) {
    if (isPathRow(y - 1) || isPathRow(y + size)) bandRows.push(y);
  }
  const columns: number[] = [];
  for (let x = ENTRANCE.x - size; x >= 1; x -= size) columns.push(x);
  for (let x = ENTRANCE.x + 1; x + size <= GRID_SIZE - 1; x += size) columns.push(x);

  let placed = 0;
  for (const y of bandRows) {
    for (const x of columns) {
      if (placed === count) break;
      const p = plan(placed);
      if (!p || !run({ type: 'place', kind: 'habitat', defId: p.habitatId, x, y })) continue;
      const habitatId = state.nextId - 1;
      for (let i = 0; i < p.animals; i++) {
        run({ type: 'buyAnimal', habitatId, speciesId: p.speciesId, sex: i % 2 === 0 ? 'm' : 'f' });
      }
      if (p.equipment) run({ type: 'equip', habitatId, equipment: p.equipment });
      placed++;
    }
  }

  const shopDefs = ALL_SHOPS.filter((s) => s.unlockLevel <= level);
  let shops = 0;
  for (let y = 0; y < GRID_SIZE; y++) {
    if (!isPathRow(y)) continue;
    for (const x of [0, GRID_SIZE - 1]) {
      const def = shopDefs[shops % shopDefs.length];
      if (def && run({ type: 'place', kind: 'shop', defId: def.id, x, y })) shops++;
    }
  }

  for (const s of ALL_STOCK) run({ type: 'buyStock', item: s.id, amount: s.baseCapacity });

  const habitats = state.objects.filter((o) => o.kind === 'habitat');
  const counts: StressCounts = {
    habitats: habitats.length,
    animals: habitats.reduce((n, h) => n + h.animals.length, 0),
    paths: state.objects.filter((o) => o.kind === 'path').length,
    shops,
  };
  return { state, counts };
}

/** The fixed fps baseline: four species in three habitat types, STRESS_ANIMALS_PER_HABITAT animals per habitat. */
export function buildStressSave(now: number, playerId: string, seed: number): { state: GameState; counts: StressCounts } {
  const habitatTypes = STRESS_HABITAT_TYPES.map(getHabitat);
  const species = STRESS_SPECIES.map(getSpecies);
  return buildLayout(now, playerId, seed, STRESS_LEVEL, STRESS_HABITAT_TYPES, (i) => {
    const def = habitatTypes[i % habitatTypes.length];
    const sp = species[i % species.length];
    return def && sp ? { habitatId: def.id, speciesId: sp.id, animals: STRESS_ANIMALS_PER_HABITAT } : undefined;
  });
}

/**
 * The fps worst case (spec 2026-12-06-breeding-4 "Teljesítmény": up to 300 animals): FULL_HABITATS habitats, each
 * filled to its head count with one of the FULL_SPECIES model species that take the most animals (in turn, each in
 * its own habitat type), with the pieces of equipment in turn. The level is the lowest that unlocks them.
 */
export function buildFullStressSave(now: number, playerId: string, seed: number): { state: GameState; counts: StressCounts } {
  const species = [...SPECIES_WITH_MODEL].sort((a, b) => b.maxAdults - a.maxAdults).slice(0, FULL_SPECIES);
  const types = [...new Set(species.map((s) => s.habitat))];
  const level = Math.max(...species.flatMap((s) => [s.unlockLevel, getHabitat(s.habitat).unlockLevel]));
  return buildLayout(
    now,
    playerId,
    seed,
    level,
    types,
    (i) => {
      const sp = species[i % species.length];
      return sp && { habitatId: sp.habitat, speciesId: sp.id, animals: sp.maxAdults, equipment: EQUIPMENT_KINDS[i % EQUIPMENT_KINDS.length] };
    },
    FULL_HABITATS,
  );
}

/**
 * Plan of the mixed save, from the species that have a model (SPECIES_WITH_MODEL):
 * - Species: MIXED_MIN_SPECIES species get one habitat each: first the one with the largest maxAdults of every
 *   habitat type (ties in data order), then the largest of the rest. The habitats beyond them repeat that list,
 *   until there are STRESS_HABITATS habitats. Large head counts come first so the habitats can hold MIXED_ANIMALS animals.
 * - Habitat type: the species' own `habitat`.
 * - Animals: every habitat starts with one animal; the rest are dealt one at a time round-robin over the
 *   habitats not yet at their species' maxAdults, until MIXED_ANIMALS animals are placed.
 */
function mixedPlan(): HabitatPlan[] {
  const ranked = [...SPECIES_WITH_MODEL].sort((a, b) => b.maxAdults - a.maxAdults);
  // The largest species of every habitat type first, so every type is in the save, then the largest of the rest.
  const firstOfType = ranked.filter((s, i) => ranked.findIndex((r) => r.habitat === s.habitat) === i);
  const distinct = [...firstOfType, ...ranked.filter((s) => !firstOfType.includes(s))].slice(0, MIXED_MIN_SPECIES);
  const species = Array.from({ length: STRESS_HABITATS }, (_, i) => distinct[i % distinct.length]);
  const counts = species.map(() => 1);
  let left = MIXED_ANIMALS - counts.length;
  while (left > 0) {
    let dealt = false;
    for (let i = 0; i < species.length && left > 0; i++) {
      const sp = species[i];
      const n = counts[i] ?? 0;
      if (!sp || n >= sp.maxAdults) continue;
      counts[i] = n + 1;
      left--;
      dealt = true;
    }
    if (!dealt) throw new Error('The chosen species cannot hold the animals of the mixed save');
  }
  return species.flatMap((sp, i) => (sp ? [{ habitatId: sp.habitat, speciesId: sp.id, animals: counts[i] ?? 0 }] : []));
}

/**
 * A realistic late zoo for the fps measurement: STRESS_HABITATS habitats with MIXED_ANIMALS animals of at
 * least MIXED_MIN_SPECIES model species in every habitat type (distribution rule in mixedPlan). The level is
 * the lowest that unlocks every habitat and species used.
 */
export function buildMixedStressSave(now: number, playerId: string, seed: number): { state: GameState; counts: StressCounts } {
  const plan = mixedPlan();
  const level = Math.max(...plan.flatMap((p) => [getHabitat(p.habitatId).unlockLevel, getSpecies(p.speciesId).unlockLevel]));
  return buildLayout(now, playerId, seed, level, plan.map((p) => p.habitatId), (i) => plan[i]);
}

/**
 * The reference player's zoo at the first whole simulated day count whose level is at least `targetLevel`, playing
 * with the species that have a model only (SPECIES_WITH_MODEL); undefined when REFERENCE_PLAYER.days is not enough.
 */
export function buildLevelStressSave(targetLevel: number): { state: GameState; days: number } | undefined {
  for (let days = 1; days <= REFERENCE_PLAYER.days; days++) {
    const final = simulateDetailed({ ...REFERENCE_PLAYER, days, species: SPECIES_WITH_MODEL }).final;
    if (final.level >= targetLevel) return { state: final, days };
  }
  return undefined;
}

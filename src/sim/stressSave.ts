import { ALL_SHOPS, ALL_STOCK, ENTRANCE, GRID_SIZE, getHabitat, getSpecies } from '../data';
import { applyCommand, createNewGame, type Command, type GameState } from '../game';

// Stress-test save for the fps measurement: a full zoo built through the real game logic (applyCommand),
// so the result is valid by construction. Pure module: tools/stressSave.ts writes it to a file.

export const STRESS_HABITATS = 30;
export const STRESS_ANIMALS_PER_HABITAT = 4;
/**
 * Fixed species and habitat lists, so the fps baseline keeps the same content when unlock levels are
 * recalibrated. All four species have a model and take STRESS_ANIMALS_PER_HABITAT adults.
 */
export const STRESS_SPECIES: readonly string[] = ['zebra', 'donkey', 'alpaca', 'deer'];
const STRESS_HABITAT_TYPES: readonly string[] = ['meadow', 'forest', 'rocky'];
/** High enough that every habitat, shop and species used below is unlocked. */
const STRESS_LEVEL = 10;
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

function tryRun(state: GameState, cmd: Command, now: number): GameState | null {
  const r = applyCommand(state, cmd, now);
  return r.ok ? r.state : null;
}

const isPathRow = (y: number): boolean => y % ROW_PERIOD === PATH_ROW_OFFSET;

/**
 * Layout: a path column above the entrance, horizontal path rows crossing it, two-tile habitats touching a
 * path row above or below, and a shop at both ends of every path row. Candidates that do not fit are
 * skipped, so on a different grid it places as many as it can (counts tell how many).
 */
export function buildStressSave(now: number, playerId: string, seed: number): { state: GameState; counts: StressCounts } {
  let state: GameState = { ...createNewGame(now, playerId, seed), level: STRESS_LEVEL, coins: STRESS_COINS };
  const run = (cmd: Command): boolean => {
    const next = tryRun(state, cmd, now);
    if (next) state = next;
    return next !== null;
  };

  for (let y = 0; y < ENTRANCE.y; y++) {
    if (isPathRow(y)) for (let x = 1; x < GRID_SIZE - 1; x++) run({ type: 'place', kind: 'path', x, y });
    else run({ type: 'place', kind: 'path', x: ENTRANCE.x, y });
  }

  const habitatDefs = STRESS_HABITAT_TYPES.map(getHabitat);
  const species = STRESS_SPECIES.map(getSpecies);
  // Every slot is as large as the largest habitat, so any of them fits any slot.
  const size = Math.max(...habitatDefs.map((h) => h.size));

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
      if (placed === STRESS_HABITATS) break;
      const def = habitatDefs[placed % habitatDefs.length];
      const sp = species[placed % species.length];
      if (!def || !sp || !run({ type: 'place', kind: 'habitat', defId: def.id, x, y })) continue;
      const habitatId = state.nextId - 1;
      for (let i = 0; i < STRESS_ANIMALS_PER_HABITAT; i++) {
        run({ type: 'buyAnimal', habitatId, speciesId: sp.id, sex: i % 2 === 0 ? 'm' : 'f' });
      }
      placed++;
    }
  }

  const shopDefs = ALL_SHOPS.filter((s) => s.unlockLevel <= STRESS_LEVEL);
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

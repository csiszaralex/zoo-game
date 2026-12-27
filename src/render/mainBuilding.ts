import { ENTRANCE, GRID_SIZE, MAIN_BUILDING_LEVELS } from '../data';
import type { GroundRect, TileXY } from './tiles';
import { ENTRANCE_X, YARDS, type EntranceYard } from './entranceLayout';
import { propHeight } from './props';
import { FORECOURT_ROW, GRID_HALF, tilesIn } from './tiles';

// Where the main building stands and which model it wears: it grows with the level of the park. Render only, the game logic has
// no main building position.

/** One look of the main building. */
export interface MainBuildingStage {
  /** The level it is built at. */
  level: number;
  /** Prop kind (PROPS). */
  prop: string;
  /** World position of the model's origin on the ground. */
  at: readonly [x: number, z: number];
  /** The tiles it stands on, all outside the plot: a tool swept over one of them reaches the building. */
  tiles: readonly TileXY[];
  /** The world point its coin, gains and arrow float over. */
  top: readonly [x: number, y: number, z: number];
  /** The size of its coin, 1 being a shop's: a bigger building needs a bigger one. */
  coinScale: number;
  /** The ground kept free for it, and the parking lot beside or below. */
  yard: EntranceYard;
}

/** The larger stages stand in the middle of the forecourt's depth, so even the towers hide next to nothing of the plot. */
const FORECOURT_Z = FORECOURT_ROW + 1.5 - GRID_HALF;

/**
 * A stage in the forecourt: its model reaches from `minX` to `maxX` of its origin. `top`, from the origin too, is in front of a roof:
 * over the towers the coin would float among those of the shops behind.
 */
function inForecourt(level: number, prop: string, x: number, minX: number, maxX: number, top: MainBuildingStage['top'], yard: EntranceYard): MainBuildingStage {
  const rect: GroundRect = { minX: x + minX, maxX: x + maxX, minZ: FORECOURT_Z - 1.5, maxZ: FORECOURT_Z + 1.5 };
  return { level, prop, at: [x, FORECOURT_Z], tiles: tilesIn(rect), top: [x + top[0], top[1], FORECOURT_Z + top[2]], coinScale: 1.6, yard };
}

export const MAIN_BUILDING_STAGES: readonly MainBuildingStage[] = [
  // Two cells wide, on the apron row right of the entrance.
  {
    level: MAIN_BUILDING_LEVELS[0],
    prop: 'main-building',
    at: [ENTRANCE_X + 2.5, GRID_HALF + 0.5],
    tiles: [2, 3].map((dx) => ({ x: ENTRANCE.x + dx, y: GRID_SIZE })),
    top: [ENTRANCE_X + 2.5, propHeight('main-building'), GRID_HALF + 0.5],
    coinScale: 1,
    yard: YARDS.apron,
  },
  inForecourt(MAIN_BUILDING_LEVELS[1], 'main-building-2', ENTRANCE_X + 2.6, -1.35, 1.35, [0.4, 2.1, 0.8], YARDS.right),
  // From here on the road runs through it, and its origin is in the middle of the road.
  inForecourt(MAIN_BUILDING_LEVELS[2], 'main-building-3', ENTRANCE_X, -1.8, 4.5, [3.55, 2.4, 0.85], YARDS.across),
  inForecourt(MAIN_BUILDING_LEVELS[3], 'main-building-4', ENTRANCE_X, -3.6, 3.6, [0.4, 3.3, 0.85], YARDS.lawn),
];

/** How the main building looks at `level`. */
export function mainBuildingAt(level: number): MainBuildingStage {
  return MAIN_BUILDING_STAGES.findLast((s) => s.level <= level) ?? MAIN_BUILDING_STAGES[0]!;
}

import { ENTRANCE } from '../data';
import { PALETTE } from './palette';
import { between, seeded } from './random';
import { APRON_DEPTH, FORECOURT_DEPTH, GRID_HALF, PATH_HEIGHT, tileCenter, type GroundRect } from './tiles';
import { CAMERA_ELEVATION, COS_A, MIN_ZOOM_SHARE, alongView } from './view';
import { ASPECT_MAX, ASPECT_MIN, FOREST_HALF, viewHalfSize } from './viewReach';
import { MAX_VISITORS } from './wander';

/**
 * The entrance road and the parking lot below the apron (render only: the game has no road, parking or cars). The
 * road continues the cobbled approach in front of the entrance (Ground) straight out to the forest's edge, the parking
 * lot opens off its -x side. Where the lot is and what else is kept free grows with the main building (EntranceYard).
 */

/** World x of the entrance tile's center: the middle of the approach and the road. */
export const ENTRANCE_X = tileCenter(ENTRANCE.x, ENTRANCE.y)[0];

/** Half the road's width (world units): a little wider than the 1-tile cobbled approach it continues. */
export const ROAD_HALF = 0.7;
/** The road starts at the apron's bottom edge, where the cobbled approach (Ground) ends, and runs to FOREST_HALF. */
export const ROAD_START_Z = GRID_HALF + APRON_DEPTH;
/** Top of the road and the parking lot's concrete above the ground plane: as high as a path tile. */
export const ROAD_TOP = PATH_HEIGHT;

/** The parking lot's stalls: STALLS_PER_ROW side by side in each of two rows, with a driving aisle between the rows. */
export const STALL_WIDTH = 0.55;
export const STALL_DEPTH = 1;
export const STALLS_PER_ROW = 8;
export const AISLE_DEPTH = 1;

/** The road: from the apron's bottom edge to FOREST_HALF, ROAD_HALF either side of ENTRANCE_X. */
export const ROAD: GroundRect = { minX: ENTRANCE_X - ROAD_HALF, maxX: ENTRANCE_X + ROAD_HALF, minZ: ROAD_START_Z, maxZ: FOREST_HALF };

/**
 * The stretch of road nothing may hide (hidesClearing): from the apron out to the farthest road point the starting view
 * shows (zoom fitZoom, pan target at the grid center) on a canvas from ASPECT_MIN to ASPECT_MAX. That view's half
 * height is MIN_ZOOM_SHARE of the fully zoomed-out one (viewHalfSize); its bottom edge lies half height / sin(elevation)
 * along the ground toward the camera (groundAt), and a road point (ENTRANCE_X, z) is that near when its alongView
 * equals it, alongView(ENTRANCE_X, 0) + z cos A.
 */
export const ROAD_KEPT_IN_VIEW: GroundRect = {
  ...ROAD,
  maxZ: Math.max(
    ...[ASPECT_MIN, ASPECT_MAX].map((aspect) => {
      const near = (viewHalfSize(aspect)[1] * MIN_ZOOM_SHARE) / Math.sin(CAMERA_ELEVATION);
      return (near - alongView(ENTRANCE_X, 0)) / COS_A;
    }),
  ),
};

/** The ground beside the road that the forest leaves free, for one look of the main building (MAIN_BUILDING_STAGES). */
export interface EntranceYard {
  parking: GroundRect;
  /** Kept free for the main building: it stands wholly on these when it is larger than the apron. */
  building: readonly GroundRect[];
}

/** World x of the parking lot's far edge, in every yard. */
export const PARKING_MIN_X = ROAD.minX - STALLS_PER_ROW * STALL_WIDTH;
/** World x of the forecourt's right edge. */
export const FORECOURT_MAX_X = ENTRANCE_X + 5;
/** World z of the forecourt's bottom edge. */
const FORECOURT_MAX_Z = ROAD_START_Z + FORECOURT_DEPTH;
/** On the apron or right of the road alone the main building leaves the lot this close to the apron: its cars still hide nothing of the zoo (hidesZoo). */
const PARKING_GAP = 0.5;

/** The parking lot starting at `minZ`: against the road's -x edge, two rows of stalls and the aisle, 4.4 x 3 world units. */
const parkingAt = (minZ: number): GroundRect => ({ minX: PARKING_MIN_X, maxX: ROAD.minX, minZ, maxZ: minZ + 2 * STALL_DEPTH + AISLE_DEPTH });

const NEAR_PARKING = parkingAt(ROAD_START_Z + PARKING_GAP);
const RIGHT_OF_ROAD: GroundRect = { minX: ROAD.maxX, maxX: FORECOURT_MAX_X, minZ: ROAD_START_Z, maxZ: FORECOURT_MAX_Z };
const FORECOURT: GroundRect = { ...RIGHT_OF_ROAD, minX: ENTRANCE_X - 4 };
const FRONT_LAWN: GroundRect = { ...RIGHT_OF_ROAD, minZ: FORECOURT_MAX_Z, maxZ: FORECOURT_MAX_Z + 2.5 };

/** The yards from the smallest main building to the largest: the forest and the parking lot give way only as it needs the room. */
export const YARDS = {
  /** The building stands on the apron. */
  apron: { parking: NEAR_PARKING, building: [] },
  /** Right of the road. */
  right: { parking: NEAR_PARKING, building: [RIGHT_OF_ROAD] },
  /** On both sides of the road, the parking lot below it. */
  across: { parking: parkingAt(FORECOURT_MAX_Z), building: [FORECOURT] },
  /** The same with a lawn in front of the right wing. */
  lawn: { parking: parkingAt(FORECOURT_MAX_Z), building: [FORECOURT, FRONT_LAWN] },
} as const satisfies Record<string, EntranceYard>;

/** Distance from (x, z) to `r` (0 inside it). */
function rectDistance(x: number, z: number, r: GroundRect): number {
  const dx = Math.max(r.minX - x, 0, x - r.maxX);
  const dz = Math.max(r.minZ - z, 0, z - r.maxZ);
  return Math.hypot(dx, dz);
}

/** Distance from (x, z) to the clearing of the road and the `yard` (0 on them). The road runs on past FOREST_HALF. */
export function clearingDistance(x: number, z: number, yard: EntranceYard = YARDS.apron): number {
  return Math.min(...[{ ...ROAD, maxZ: Infinity }, yard.parking, ...yard.building].map((r) => rectDistance(x, z, r)));
}

/**
 * The band along the clearing's edge where the forest's edge stands: scenery trees, bushes and rocks (sceneryLayout),
 * and no canopy crown nearer the clearing than this plus its own radius (forestLayout).
 */
export const EDGE_BAND = 1;

/** A stall: its center and which way a car parked in it faces (+1: toward +z, -1: toward -z). */
export interface Stall {
  x: number;
  z: number;
  facing: 1 | -1;
}

/** The stalls of both rows, each facing the aisle between them. */
export function parkingStalls({ parking }: EntranceYard = YARDS.apron): Stall[] {
  const stalls: Stall[] = [];
  const rows: [number, 1 | -1][] = [
    [parking.minZ + STALL_DEPTH / 2, 1],
    [parking.maxZ - STALL_DEPTH / 2, -1],
  ];
  for (const [z, facing] of rows) {
    for (let i = 0; i < STALLS_PER_ROW; i++) stalls.push({ x: parking.minX + (i + 0.5) * STALL_WIDTH, z, facing });
  }
  return stalls;
}

/** Car size (world units): body, cabin on top of it and wheels, all boxes (entranceGeometry). */
export const CAR = {
  length: 0.8,
  width: 0.4,
  /** The body's underside clears the road by this much; the wheels fill the gap. */
  clearance: 0.07,
  bodyHeight: 0.2,
  cabinLength: 0.42,
  cabinWidth: 0.36,
  cabinHeight: 0.15,
  wheelSize: 0.14,
  wheelWidth: 0.06,
} as const;
/** Height of a car's top above the ground plane: it stands on the parking lot's concrete. */
export const CAR_TOP = ROAD_TOP + CAR.clearance + CAR.bodyHeight + CAR.cabinHeight;
/** Farthest horizontal reach of a car from its center (half its body's diagonal). */
export const CAR_REACH = Math.hypot(CAR.length / 2, CAR.width / 2);

/** The car paints (PALETTE) a parked car is picked from. */
const CAR_COLORS: readonly string[] = [PALETTE.carRed, PALETTE.carBlue, PALETTE.carYellow, PALETTE.carWhite, PALETTE.carGreen];
/** Fixed seed: the same cars in every zoo and on every load. */
const CAR_SEED = 0xca75;

/** A parked car: its center on the ground, turned by rotY (0: facing +z), in one of the car paints. */
export interface CarPiece {
  x: number;
  z: number;
  rotY: number;
  color: string;
}

/** Cars in the lot for this many visitor figures: as full as the paths are (MAX_VISITORS), with a car for the first visitor. */
export function carsFor(figures: number, stalls: number): number {
  return figures === 0 ? 0 : Math.max(1, Math.round((stalls * figures) / MAX_VISITORS));
}

/**
 * The first `count` parked cars, each facing the aisle. Every stall has a fixed car (paint and the hand-parked
 * offset) and a fixed place in a shuffled filling order, so more visitors add cars without moving or repainting
 * the ones already parked, and the lot fills in no visible pattern. In another yard they stand in the same stalls.
 */
export function parkedCars(count: number, yard: EntranceYard = YARDS.apron): CarPiece[] {
  const rand = seeded(CAR_SEED);
  const cars = parkingStalls(yard).map((s) => {
    const color = CAR_COLORS[Math.floor(rand() * CAR_COLORS.length)]!;
    // A car stands a little off its stall's center, as parked by hand.
    const jitter = between(-0.04, 0.04, rand);
    return { order: rand(), car: { x: s.x + jitter, z: s.z, rotY: s.facing === 1 ? 0 : Math.PI, color } };
  });
  return cars
    .sort((a, b) => a.order - b.order)
    .slice(0, count)
    .map((c) => c.car);
}

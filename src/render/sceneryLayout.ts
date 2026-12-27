import { AREA_DEPTH, type AreaId } from '../data';
import { EDGE_BAND, FORECOURT_MAX_X, PARKING_MIN_X, ROAD_KEPT_IN_VIEW, YARDS, clearingDistance, type EntranceYard } from './entranceLayout';
import { offBrook } from './landscapeLayout';
import type { PropPlacement } from './PropInstances';
import { propDef } from './props';
import { between, seeded, type Rand } from './random';
import { APRON_DEPTH, GRID_HALF, areaRect, type GroundRect } from './tiles';
import { COS_A, SIN_A, coverOf } from './view';
import { FOREST_HALF, seenFromSomeView } from './viewReach';

/** A scenery model, how often it is picked relative to the others, and its size for the view rule (hidesZoo). */
export interface SceneryProp {
  kind: string;
  weight: number;
  /** A tree: it stands only where even the tallest tree hides no part of the zoo (TALL_HEIGHT, TALL_REACH). */
  tall: boolean;
  /** Farthest horizontal reach of the model from its origin, in glTF units (sceneryLayout.test.ts checks the files). */
  rawReach: number;
}

/** The scenery models around the zoo (docs/art/environment-assets.md, "Táj a pálya körül"). */
export const SCENERY_PROPS: readonly SceneryProp[] = [
  { kind: 'tree_default', weight: 3, tall: true, rawReach: 0.38 },
  { kind: 'tree_oak_dark', weight: 2, tall: true, rawReach: 0.37 },
  { kind: 'tree_pineRoundA', weight: 3, tall: true, rawReach: 0.36 },
  { kind: 'plant_bushDetailed', weight: 3, tall: false, rawReach: 0.31 },
  { kind: 'rock_largeC', weight: 1, tall: false, rawReach: 0.61 },
];
const LOW_PROPS = SCENERY_PROPS.filter((p) => !p.tall);

/** The areas bought beside the plot: the scenery and the forest keep off them as off the plot. */
export type Areas = readonly AreaId[];

/** The wild flowers of spring (meadowFlowers). */
const FLOWERS = ['flower_redA', 'flower_yellowA', 'flower_purpleA'] as const;
const FLOWER_SEED = 0xf10e5;
/** Spacing of their candidate spots, and the share of the spots that get a flower. */
const FLOWER_SPACING = 0.7;
const FLOWER_DENSITY = 0.4;

/** The scenery ring starts this far outside the zoo's edge (below the apron row on the bottom side)... */
export const SCENERY_GAP = 0.4;
/** ...and ends this far outside it: a ring 3.6 tiles wide. */
export const SCENERY_OUTER = 4;
/** Spacing of the candidate spots, each jittered by up to JITTER either way on both axes. */
const SPACING = 0.8;
const JITTER = 0.3;
/** Share of the candidate spots that get a model: dense, so the ring reads as the edge of the forest behind it (forestLayout). */
const DENSITY = 0.9;
/** A model's scale is its PROPS scale times a factor in this range. */
const SCALE_MIN = 0.8;
export const SCALE_MAX = 1.25;
/** Fixed seed: the scenery is the same in every zoo and on every load. */
const SCENERY_SEED = 0x5ce4e7;

const TALL_PROPS = SCENERY_PROPS.filter((p) => p.tall);
/** Height and reach (world units) of the tallest tree at the largest scale: every tree is checked as if it were this one. */
export const TALL_HEIGHT = Math.max(...TALL_PROPS.map((p) => propDef(p.kind).rawHeight * propDef(p.kind).scale)) * SCALE_MAX;
export const TALL_REACH = Math.max(...TALL_PROPS.map((p) => p.rawReach * propDef(p.kind).scale)) * SCALE_MAX;

/** True when the segment from (x, z) along (dx, dz) touches the rectangle [minX, maxX] x [minZ, maxZ] (slab test). */
function segmentHitsRect(x: number, z: number, dx: number, dz: number, minX: number, maxX: number, minZ: number, maxZ: number): boolean {
  let t0 = 0;
  let t1 = 1;
  for (const [p, d, lo, hi] of [
    [x, dx, minX, maxX],
    [z, dz, minZ, maxZ],
  ] as const) {
    if (Math.abs(d) < 1e-12) {
      if (p < lo || p > hi) return false;
      continue;
    }
    const a = (lo - p) / d;
    const b = (hi - p) / d;
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
    if (t0 > t1) return false;
  }
  return true;
}

/**
 * True when something `height` tall reaching `radius` around (x, z) could hide part of the ground rectangle `r` from
 * the camera. The camera looks down at CAMERA_ELEVATION from the CAMERA_AZIMUTH side (+x and +z), so a point `height`
 * up hides the ground up to coverOf(height) farther along the view direction, toward -x and -z. The thing is taken as
 * a column: the segment from its foot to the end of its top's cover, widened by its reach, must miss the rectangle.
 * Behind it (-x, -z) only something reaching over its edge fails.
 */
export function hidesRect(x: number, z: number, height: number, radius: number, r: GroundRect): boolean {
  const cover = coverOf(height);
  return segmentHitsRect(
    x,
    z,
    -cover * SIN_A,
    -cover * COS_A,
    r.minX - radius,
    r.maxX + radius,
    r.minZ - radius,
    r.maxZ + radius,
  );
}

/** The plot and the apron row below it. */
const PLOT: GroundRect = { minX: -GRID_HALF, maxX: GRID_HALF, minZ: -GRID_HALF, maxZ: GRID_HALF + APRON_DEPTH };

/** True when something `height` tall reaching `radius` around (x, z) could hide part of the zoo that owns `areas` (hidesRect). */
export function hidesZoo(x: number, z: number, height: number, radius: number, areas: Areas = []): boolean {
  return hidesRect(x, z, height, radius, PLOT) || areas.some((a) => hidesRect(x, z, height, radius, areaRect(a)));
}

/**
 * True when something `height` tall reaching `radius` around (x, z) could hide part of the `yard`, or of the road from the apron out to ROAD_KEPT_IN_VIEW.maxZ (hidesRect), the same rule as for the zoo.
 */
export function hidesClearing(x: number, z: number, height: number, radius: number, yard: EntranceYard = YARDS.apron): boolean {
  return [yard.parking, ...yard.building, ROAD_KEPT_IN_VIEW].some((r) => hidesRect(x, z, height, radius, r));
}

/** True when something could hide part of the zoo or of the clearing (hidesZoo, hidesClearing). */
function hidesAny(x: number, z: number, height: number, radius: number, areas: Areas, yard: EntranceYard): boolean {
  return hidesZoo(x, z, height, radius, areas) || hidesClearing(x, z, height, radius, yard);
}

/**
 * Distance of (x, z) outside the edge of the zoo that owns `areas`, along the farther axis: from the nearer of the plot
 * and the areas. Negative inside them.
 */
export function outside(x: number, z: number, areas: Areas = []): number {
  let distance = Math.max(Math.abs(x), Math.abs(z)) - GRID_HALF;
  for (const a of areas) {
    const r = areaRect(a);
    distance = Math.min(distance, Math.max(r.minX - x, x - r.maxX, r.minZ - z, z - r.maxZ));
  }
  return distance;
}

/**
 * How far (x, z) is from the nearest place scenery must leave free: the plot and the areas plus SCENERY_GAP and the
 * apron row below the plot. Negative inside them. (The road and the parking lot keep their own distance, clearingDistance.)
 */
export function clearance(x: number, z: number, areas: Areas = []): number {
  let room = outside(x, z, areas) - SCENERY_GAP;
  if (z > GRID_HALF) {
    // The apron row below the grid, as wide as the grid.
    const apron = Math.max(Math.abs(x) - GRID_HALF, z - GRID_HALF - APRON_DEPTH) - SCENERY_GAP;
    room = Math.min(room, apron);
  }
  return room;
}

/**
 * True where the ring's lattice may put scenery: in the ring, clear of the zoo and the apron row (clearance), and
 * beyond the edge band of the road and the parking lot (EDGE_BAND), which gets its own row of models (sceneryLayout).
 */
export function inSceneryRing(x: number, z: number, areas: Areas = [], yard: EntranceYard = YARDS.apron): boolean {
  return clearance(x, z, areas) >= 0 && outside(x, z, areas) <= SCENERY_OUTER && clearingDistance(x, z, yard) >= EDGE_BAND;
}

/** Spacing and jitter of the candidate spots in the edge band along the road and the parking lot. */
const BAND_SPACING = 0.5;
const BAND_JITTER = 0.15;
/** Share of the edge band's candidate spots that get a model. */
const BAND_DENSITY = 0.85;
/** A model in the edge band keeps this much room between its reach and the clearing. */
export const EDGE_GAP = 0.05;

/** A prop from `list` by weight, with one draw of `rand`. */
function pick(list: readonly SceneryProp[], rand: Rand): SceneryProp {
  const total = list.reduce((s, p) => s + p.weight, 0);
  let r = rand() * total;
  for (const p of list) {
    r -= p.weight;
    if (r < 0) return p;
  }
  const last = list[list.length - 1];
  if (!last) throw new Error('pick needs at least one prop');
  return last;
}

/** The model for a spot after the view rule, with its scale, or null where nothing may stand there. */
function placeable(x: number, z: number, picked: SceneryProp, low: SceneryProp, factor: number, areas: Areas, yard: EntranceYard): { prop: SceneryProp; scale: number } | null {
  // A tree that could hide part of the zoo or of the clearing (at the tallest tree's size) gives way to a low bush or
  // rock, and a low one that still would (at its own size) is left out.
  const prop = picked.tall && hidesAny(x, z, TALL_HEIGHT, TALL_REACH, areas, yard) ? low : picked;
  const def = propDef(prop.kind);
  const scale = def.scale * factor;
  if (!prop.tall && hidesAny(x, z, def.rawHeight * scale, prop.rawReach * scale, areas, yard)) return null;
  return { prop, scale };
}

/** A tree this far outside every view can still show: its top reaches coverOf(TALL_HEIGHT) up the screen. */
const TALL_SEEN_MARGIN = coverOf(TALL_HEIGHT) + TALL_REACH;

function add(props: Map<string, PropPlacement[]>, kind: string, placement: PropPlacement) {
  const list = props.get(kind) ?? [];
  list.push(placement);
  props.set(kind, list);
}

/**
 * The scenery around the zoo that owns `areas` and has this `yard`, the same on every call, and away from a new area or a larger yard as it was before: trees, bushes and rocks on a jittered lattice over the ring
 * (inSceneryRing), and a denser row of them in the edge band along the road and the parking lot (EDGE_BAND), from the
 * apron out to the forest's edge, so the forest meets the clearing with whole trees rather than canopy crowns. An edge
 * model keeps its whole reach off the clearing (EDGE_GAP). Nothing hides any part of the zoo, the parking lot or the
 * road near the entrance from the camera (hidesZoo, hidesClearing), nor stands in the brook (offBrook): on their camera sides (+x, +z) the band next to
 * them holds only bushes and rocks, and the trees stand farther out; on their far sides the trees stay. Grouped by
 * prop kind for PropGroups.
 */
export function sceneryLayout(areas: Areas = [], yard: EntranceYard = YARDS.apron): Map<string, PropPlacement[]> {
  const rand = seeded(SCENERY_SEED);
  const props = new Map<string, PropPlacement[]>();
  // Over the ring of a zoo with every area, so every spot keeps its draws whichever areas are bought.
  const reach = GRID_HALF + AREA_DEPTH + SCENERY_OUTER;
  for (let gz = -reach; gz <= reach; gz += SPACING) {
    for (let gx = -reach; gx <= reach; gx += SPACING) {
      const x = gx + between(-JITTER, JITTER, rand);
      const z = gz + between(-JITTER, JITTER, rand);
      const picked = pick(SCENERY_PROPS, rand);
      const low = pick(LOW_PROPS, rand);
      const keep = rand() < DENSITY;
      const factor = between(SCALE_MIN, SCALE_MAX, rand);
      const rotY = rand() * 2 * Math.PI;
      if (!keep || !inSceneryRing(x, z, areas, yard)) continue;
      const placed = placeable(x, z, picked, low, factor, areas, yard);
      if (placed && offBrook(x, z, placed.prop.rawReach * placed.scale, areas)) add(props, placed.prop.kind, { pos: [x, 0, z], rotY, scale: placed.scale });
    }
  }
  // The edge band: over the surroundings of the road and the widest yard, so every spot keeps its draws in every yard, from the grid's bottom edge to past FOREST_HALF.
  for (let gz = GRID_HALF; gz <= FOREST_HALF + EDGE_BAND; gz += BAND_SPACING) {
    for (let gx = PARKING_MIN_X - EDGE_BAND; gx <= FORECOURT_MAX_X + EDGE_BAND; gx += BAND_SPACING) {
      const x = gx + between(-BAND_JITTER, BAND_JITTER, rand);
      const z = gz + between(-BAND_JITTER, BAND_JITTER, rand);
      const picked = pick(SCENERY_PROPS, rand);
      const low = pick(LOW_PROPS, rand);
      const keep = rand() < BAND_DENSITY;
      const factor = between(SCALE_MIN, SCALE_MAX, rand);
      const rotY = rand() * 2 * Math.PI;
      const d = clearingDistance(x, z, yard);
      if (!keep || d >= EDGE_BAND || clearance(x, z, areas) < 0 || !seenFromSomeView(x, z, TALL_SEEN_MARGIN)) continue;
      const placed = placeable(x, z, picked, low, factor, areas, yard);
      if (placed && d - placed.prop.rawReach * placed.scale >= EDGE_GAP) {
        add(props, placed.prop.kind, { pos: [x, 0, z], rotY, scale: placed.scale });
      }
    }
  }
  return props;
}

/** Wild flowers in the meadow around the zoo, between the scenery of the ring and the edge band, by prop kind for PropGroups. */
export function meadowFlowers(areas: Areas = [], yard: EntranceYard = YARDS.apron): Map<string, PropPlacement[]> {
  const rand = seeded(FLOWER_SEED);
  const props = new Map<string, PropPlacement[]>();
  const reach = GRID_HALF + AREA_DEPTH + SCENERY_OUTER;
  for (let gz = -reach; gz <= reach; gz += FLOWER_SPACING) {
    for (let gx = -reach; gx <= reach; gx += FLOWER_SPACING) {
      const x = gx + between(-JITTER, JITTER, rand);
      const z = gz + between(-JITTER, JITTER, rand);
      const kind = FLOWERS[Math.floor(rand() * FLOWERS.length)]!;
      const keep = rand() < FLOWER_DENSITY;
      const def = propDef(kind);
      const scale = def.scale * between(SCALE_MIN, SCALE_MAX, rand);
      const rotY = rand() * 2 * Math.PI;
      const room = Math.min(clearance(x, z, areas), clearingDistance(x, z, yard) - def.rawRadius * scale - EDGE_GAP);
      if (!keep || room < 0 || outside(x, z, areas) > SCENERY_OUTER || hidesAny(x, z, def.rawHeight * scale, def.rawRadius * scale, areas, yard)) continue;
      if (offBrook(x, z, def.rawRadius * scale, areas)) add(props, kind, { pos: [x, 0, z], rotY, scale });
    }
  }
  return props;
}

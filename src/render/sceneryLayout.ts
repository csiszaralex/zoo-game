import { ENTRANCE, GRID_SIZE } from '../data';
import type { PropPlacement } from './PropInstances';
import { propDef } from './props';
import { between, seeded, type Rand } from './random';
import { APRON_DEPTH, tileCenter } from './tiles';
import { CAMERA_AZIMUTH, CAMERA_ELEVATION } from './view';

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

/** Half the grid's side (world units): the grid spans -HALF..HALF on x and z. */
const HALF = GRID_SIZE / 2;
/** The scenery ring starts this far outside the grid edge (below the apron row on the bottom side)... */
export const SCENERY_GAP = 0.4;
/** ...and ends this far outside it: a ring 3.6 tiles wide. */
export const SCENERY_OUTER = 4;
/** Half the width of the lane kept clear in front of the entrance, so the approach is not walled off by trees. */
export const ENTRANCE_LANE_HALF = 1.2;
/** Spacing of the candidate spots, each jittered by up to JITTER either way on both axes. */
const SPACING = 0.9;
const JITTER = 0.35;
/** Share of the candidate spots that get a model. */
const DENSITY = 0.7;
/** A model's scale is its PROPS scale times a factor in this range. */
const SCALE_MIN = 0.8;
export const SCALE_MAX = 1.25;
const HILL_COUNT = 9;
const HILL_RADIUS_MIN = 1.2;
const HILL_RADIUS_MAX = 2.2;
const HILL_HEIGHT_MIN = 0.6;
const HILL_HEIGHT_MAX = 1.1;
/** Step by which a hill in front of the zoo shrinks until it hides nothing of it (hidesZoo). */
const HILL_SHRINK = 0.1;
/** Models keep this share of a hill's radius away from its center, so none stands buried in the hill. */
const HILL_CLEARANCE = 0.85;
/** Fixed seed: the scenery is the same in every zoo and on every load. */
const SCENERY_SEED = 0x5ce4e7;

/** A hill: a low dome of `radius` and `height` centered at (x, z) on the ground. */
export interface HillPiece {
  x: number;
  z: number;
  radius: number;
  height: number;
}

export interface SceneryLayout {
  props: Map<string, PropPlacement[]>;
  hills: HillPiece[];
}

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
 * True when something `height` tall reaching `radius` around (x, z) could hide part of the zoo (the grid and the apron
 * row) from the camera. The camera looks down at CAMERA_ELEVATION from the CAMERA_AZIMUTH side (+x and +z), so a
 * point `height` up hides the ground up to height / tan(CAMERA_ELEVATION) farther along the view direction, toward
 * -x and -z. The thing is taken as a column: the segment from its foot to the end of its top's cover, widened by
 * its reach, must miss the zoo. Behind the zoo (-x, -z) only something reaching over its edge fails.
 */
export function hidesZoo(x: number, z: number, height: number, radius: number): boolean {
  const cover = height / Math.tan(CAMERA_ELEVATION);
  return segmentHitsRect(
    x,
    z,
    -cover * Math.sin(CAMERA_AZIMUTH),
    -cover * Math.cos(CAMERA_AZIMUTH),
    -HALF - radius,
    HALF + radius,
    -HALF - radius,
    HALF + APRON_DEPTH + radius,
  );
}

/** Distance of (x, z) outside the grid edge along the farther axis (Chebyshev distance minus half the grid). */
function outside(x: number, z: number): number {
  return Math.max(Math.abs(x), Math.abs(z)) - HALF;
}

const ENTRANCE_X = tileCenter(ENTRANCE.x, ENTRANCE.y)[0];

/**
 * How far (x, z) is from the nearest place scenery must leave free: the grid plus SCENERY_GAP, the apron row below
 * it, and the entrance lane. Negative inside them.
 */
export function clearance(x: number, z: number): number {
  let room = outside(x, z) - SCENERY_GAP;
  if (z > HALF) {
    // The apron row below the grid, as wide as the grid.
    const apron = Math.max(Math.abs(x) - HALF, z - HALF - APRON_DEPTH) - SCENERY_GAP;
    room = Math.min(room, apron, Math.abs(x - ENTRANCE_X) - ENTRANCE_LANE_HALF);
  }
  return room;
}

/** True where scenery may stand: in the ring, clear of the grid, the apron row and the entrance lane (clearance). */
export function inSceneryRing(x: number, z: number): boolean {
  return clearance(x, z) >= 0 && outside(x, z) <= SCENERY_OUTER;
}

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

/** A spot on the middle line of the ring's outer half, `t` of the way (0..1) around the square. */
function ringSpot(t: number): [number, number] {
  const r = HALF + (SCENERY_GAP + 3 * SCENERY_OUTER) / 4;
  const s = (t % 1) * 4;
  const side = Math.floor(s);
  const u = (s - side) * 2 - 1;
  switch (side) {
    case 0:
      return [u * r, -r];
    case 1:
      return [r, u * r];
    case 2:
      return [-u * r, r];
    default:
      return [-r, -u * r];
  }
}

/**
 * The scenery around the grid, the same on every call: hills on the outer half of the ring, as large as the free room
 * around them allows (clearance), then trees, bushes and rocks on a jittered lattice over the ring (inSceneryRing),
 * clear of the hills. Nothing hides any part of the zoo from the camera (hidesZoo): on the camera's sides the band
 * next to the grid holds only bushes and rocks, and the trees stand farther out. Grouped by prop kind for PropGroups.
 */
export function sceneryLayout(): SceneryLayout {
  const rand = seeded(SCENERY_SEED);
  const hills: HillPiece[] = [];
  for (let i = 0; i < HILL_COUNT; i++) {
    const [x, z] = ringSpot((i + between(-0.3, 0.3, rand)) / HILL_COUNT);
    let radius = Math.min(between(HILL_RADIUS_MIN, HILL_RADIUS_MAX, rand), clearance(x, z));
    const height = between(HILL_HEIGHT_MIN, HILL_HEIGHT_MAX, rand);
    // On the camera's sides a hill shrinks until it hides nothing of the zoo (taken as a column of its full height).
    while (radius >= HILL_RADIUS_MIN && hidesZoo(x, z, height, radius)) radius -= HILL_SHRINK;
    // A hill squeezed smaller than HILL_RADIUS_MIN (beside the entrance lane, or in front of the zoo) is left out.
    if (radius >= HILL_RADIUS_MIN) hills.push({ x, z, radius, height });
  }
  const props = new Map<string, PropPlacement[]>();
  const reach = HALF + SCENERY_OUTER;
  for (let gz = -reach; gz <= reach; gz += SPACING) {
    for (let gx = -reach; gx <= reach; gx += SPACING) {
      const x = gx + between(-JITTER, JITTER, rand);
      const z = gz + between(-JITTER, JITTER, rand);
      const picked = pick(SCENERY_PROPS, rand);
      const low = pick(LOW_PROPS, rand);
      const keep = rand() < DENSITY;
      const factor = between(SCALE_MIN, SCALE_MAX, rand);
      const rotY = rand() * 2 * Math.PI;
      if (!keep || !inSceneryRing(x, z)) continue;
      if (hills.some((h) => Math.hypot(x - h.x, z - h.z) < h.radius * HILL_CLEARANCE)) continue;
      // A tree that could hide part of the zoo (at the tallest tree's size) gives way to a low bush or rock, and a low
      // one that still would (at its own size) is left out.
      const prop = picked.tall && hidesZoo(x, z, TALL_HEIGHT, TALL_REACH) ? low : picked;
      const def = propDef(prop.kind);
      const scale = def.scale * factor;
      if (!prop.tall && hidesZoo(x, z, def.rawHeight * scale, prop.rawReach * scale)) continue;
      const list = props.get(prop.kind) ?? [];
      list.push({ pos: [x, 0, z], rotY, scale });
      props.set(prop.kind, list);
    }
  }
  return { props, hills };
}

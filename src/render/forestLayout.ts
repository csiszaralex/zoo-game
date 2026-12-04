import { PALETTE } from './palette';
import { between, seeded, type Rand } from './random';
import { EDGE_BAND, clearingDistance } from './entranceLayout';
import { SCENERY_OUTER, hidesClearing, hidesZoo, outside } from './sceneryLayout';
import { CAMERA_AZIMUTH, CAMERA_ELEVATION } from './view';
import { FOREST_HALF, seenFromSomeView } from './viewReach';

const SIN_A = Math.sin(CAMERA_AZIMUTH);
const COS_A = Math.cos(CAMERA_AZIMUTH);

/** Smallest and largest horizontal radius of a canopy crown (world units). */
export const CROWN_RADIUS_MIN = 0.55;
export const CROWN_RADIUS_MAX = 0.8;
/** Height range of a crown's top in the full forest; about as tall as the scenery trees (TALL_HEIGHT). */
export const CROWN_TOP_MIN = 1.3;
export const CROWN_TOP_MAX = 1.9;
/** A crown in front of the zoo is lowered by this step until it hides nothing of it, and left out below CROWN_TOP_FLOOR. */
export const CROWN_SHRINK = 0.1;
const CROWN_TOP_FLOOR = 0.6;
/**
 * The canopy begins this far outside the grid edge, inside the scenery ring, low and sparse, and is full height and
 * density from CANOPY_FULL on, just beyond the ring: the scenery trees stand in front of its rising edge.
 */
export const CANOPY_START = SCENERY_OUTER - 1.5;
export const CANOPY_FULL = SCENERY_OUTER + 1;
/** Share of the candidate spots kept and crown height factor at CANOPY_START; both grow linearly to 1 at CANOPY_FULL. */
const EDGE_DENSITY = 0.35;
const EDGE_HEIGHT = 0.55;
/** Spacing of the candidate spots, each jittered by up to JITTER either way on both axes. */
const SPACING = 1.1;
const JITTER = 0.3;
/** Fixed seed: the forest is the same in every zoo and on every load. */
const FOREST_SEED = 0xf0e5f;

/** The crown greens (PALETTE) and how often each is picked; the darker ones dominate, as in a forest seen from above. */
const CROWN_SHADES: readonly { color: string; weight: number }[] = [
  { color: PALETTE.canopyDeep, weight: 3 },
  { color: PALETTE.leafDark, weight: 3 },
  { color: PALETTE.leaf, weight: 2 },
  { color: PALETTE.bush, weight: 1 },
];

/** One canopy crown: a faceted blob standing on the ground at (x, z), `radius` wide and `top` tall, turned by rotY. */
export interface CrownPiece {
  x: number;
  z: number;
  radius: number;
  top: number;
  rotY: number;
  color: string;
}

function pickShade(rand: Rand): string {
  const total = CROWN_SHADES.reduce((s, c) => s + c.weight, 0);
  let r = rand() * total;
  for (const c of CROWN_SHADES) {
    r -= c.weight;
    if (r < 0) return c.color;
  }
  return CROWN_SHADES[0]!.color;
}

/**
 * Within this distance behind the clearing's edge band only crowns of the full canopy stand (full height and density,
 * not lowered for the view rule), so no lone or low crown shows beside the road or the parking lot.
 */
export const CLEARING_FULL = 1.5;

/**
 * How deep (x, z) lies in the forest: its distance past the nearer of the forest's two inner edges, the canopy's start
 * around the scenery ring (CANOPY_START outside the grid) and the edge band around the road and the parking lot
 * (EDGE_BAND from the clearing). Zero or less outside the forest. The ground's color follows it (groundShade).
 */
export function forestDepth(x: number, z: number): number {
  return Math.min(outside(x, z) - CANOPY_START, clearingDistance(x, z) - EDGE_BAND);
}

/**
 * The forest canopy around the scenery ring, the same on every call: crowns on a jittered lattice wherever some view
 * can see them (seenFromSomeView, counting how far up the screen a crown's top reaches), from CANOPY_START out. The
 * inner edge is sparse and low and rises to full density and height at CANOPY_FULL. A crown keeps its whole width
 * behind the edge band of the road and the parking lot (EDGE_BAND, where the scenery trees line the clearing), and
 * within CLEARING_FULL behind it only crowns of the full canopy stand. Like the scenery trees a crown hides no part of
 * the zoo, the parking lot or the road near the entrance (hidesZoo, hidesClearing, as a column of its top's height):
 * in front of them it is lowered, or left out. Sorted nearest the camera first (nearness).
 */
export function forestLayout(): CrownPiece[] {
  const rand = seeded(FOREST_SEED);
  const crowns: CrownPiece[] = [];
  const reach = FOREST_HALF;
  const cover = 1 / Math.tan(CAMERA_ELEVATION);
  for (let gz = -reach; gz <= reach; gz += SPACING) {
    for (let gx = -reach; gx <= reach; gx += SPACING) {
      const x = gx + between(-JITTER, JITTER, rand);
      const z = gz + between(-JITTER, JITTER, rand);
      const radius = between(CROWN_RADIUS_MIN, CROWN_RADIUS_MAX, rand);
      const full = between(CROWN_TOP_MIN, CROWN_TOP_MAX, rand);
      const keepRoll = rand();
      const rotY = rand() * 2 * Math.PI;
      const color = pickShade(rand);
      const out = outside(x, z);
      if (out < CANOPY_START) continue;
      const u = Math.min(1, (out - CANOPY_START) / (CANOPY_FULL - CANOPY_START));
      if (keepRoll >= EDGE_DENSITY + (1 - EDGE_DENSITY) * u) continue;
      // Behind the clearing's edge band, and near it only as part of the full canopy: no lone crown, and none lowered for
      // the zoo (only for the clearing, below).
      const back = clearingDistance(x, z) - EDGE_BAND - radius;
      if (back < 0) continue;
      let top = full * (EDGE_HEIGHT + (1 - EDGE_HEIGHT) * u);
      if (back < CLEARING_FULL && (u < 1 || hidesZoo(x, z, top, radius))) continue;
      // On screen a crown spans from its foot to where its top hides the ground, top / tan(elevation) toward -x, -z.
      const k = top * cover;
      if (!seenFromSomeView(x, z, radius) && !seenFromSomeView(x - k * SIN_A, z - k * COS_A, radius)) continue;
      // Lowered until it hides nothing of the zoo, the parking lot or the road near the entrance (hidesClearing): beside
      // the clearing the canopy steps down toward it like the band models in front, instead of leaving a gap.
      while (top >= CROWN_TOP_FLOOR && (hidesZoo(x, z, top, radius) || hidesClearing(x, z, top, radius))) top -= CROWN_SHRINK;
      if (top < CROWN_TOP_FLOOR) continue;
      crowns.push({ x, z, radius, top, rotY, color });
    }
  }
  // Nearest the camera first, so the GPU's depth test rejects the hidden parts of the crowns drawn after them.
  return crowns.sort((a, b) => nearness(b.x, b.z) - nearness(a.x, a.z));
}

/**
 * How near ground point (x, z) is to the camera along its view: larger is nearer. The camera looks from +x and +z
 * (CAMERA_AZIMUTH), so this is the point's distance along the ground toward it.
 */
export function nearness(x: number, z: number): number {
  return x * SIN_A + z * COS_A;
}

/**
 * The forest is split into this many square chunks per side (over -FOREST_HALF..FOREST_HALF), one instanced mesh
 * each, so three's frustum culling skips the chunks out of view (each mesh's bounding sphere spans its own crowns).
 */
export const FOREST_CHUNKS = 5;

/**
 * The crowns grouped by chunk (FOREST_CHUNKS), each chunk keeping the crowns' order (nearest the camera first); empty
 * chunks (the middle one, over the grid) are left out.
 */
export function forestChunks(crowns: readonly CrownPiece[]): CrownPiece[][] {
  const size = (2 * FOREST_HALF) / FOREST_CHUNKS;
  const cell = (v: number) => Math.min(FOREST_CHUNKS - 1, Math.max(0, Math.floor((v + FOREST_HALF) / size)));
  const chunks: CrownPiece[][] = Array.from({ length: FOREST_CHUNKS * FOREST_CHUNKS }, () => []);
  for (const c of crowns) chunks[cell(c.z) * FOREST_CHUNKS + cell(c.x)]!.push(c);
  return chunks.filter((list) => list.length > 0);
}

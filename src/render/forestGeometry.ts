import { BufferGeometry, Color, Float32BufferAttribute, IcosahedronGeometry, PlaneGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GRID_SIZE } from '../data';
import { EDGE_BAND, PARKING, ROAD, type GroundRect } from './entranceLayout';
import { forestDepth } from './forestLayout';
import { PALETTE } from './palette';
import { FOREST_HALF } from './viewReach';

/** Below the grid tiles' top (y = 0) and the apron's, so the ground around the grid shows only outside them. */
export const GROUND_Y = -0.02;
/** The meadow verge along the road and the parking lot lies this little above the ground around it, without z-fighting. */
export const VERGE_LIFT = 0.005;
const HALF = GRID_SIZE / 2;

/** Spacing of the ground's vertex lattice (world units); it lines up with the grid's edge, so the grid's hole is exact. */
const GROUND_STEP = 1;
/** The ground reaches past FOREST_HALF to the next lattice line. */
export const GROUND_HALF = HALF + Math.ceil((FOREST_HALF - HALF) / GROUND_STEP) * GROUND_STEP;
/**
 * The ground's color by how deep a point lies in the forest (forestDepth): plain meadow up to MEADOW_DEPTH into the
 * canopy, then a linear blend to the light forest green PALETTE.forestEdge by EDGE_SHADE_DEPTH, and on to the dark
 * PALETTE.forestFloor by FLOOR_DEPTH, where the canopy is full and dense. So where the forest meets the meadow, the
 * edge band or the road and parking lot, the ground between and in front of its first crowns is the meadow itself.
 */
export const MEADOW_DEPTH = 3;
export const EDGE_SHADE_DEPTH = 5;
export const FLOOR_DEPTH = 7;

/** The ground color `depth` into the forest (forestDepth), written into `target`. */
export function groundShade(depth: number, target: Color): Color {
  const meadow = new Color(PALETTE.meadow);
  const edge = new Color(PALETTE.forestEdge);
  const floor = new Color(PALETTE.forestFloor);
  if (depth <= MEADOW_DEPTH) return target.copy(meadow);
  if (depth <= EDGE_SHADE_DEPTH) return target.copy(meadow).lerp(edge, (depth - MEADOW_DEPTH) / (EDGE_SHADE_DEPTH - MEADOW_DEPTH));
  return target.copy(edge).lerp(floor, Math.min(1, (depth - EDGE_SHADE_DEPTH) / (FLOOR_DEPTH - EDGE_SHADE_DEPTH)));
}

/**
 * The ground around the grid: a square lattice of GROUND_STEP cells out to GROUND_HALF, without the cells under the
 * grid tiles, so no ground fragment is shaded under the grid. Each vertex carries its groundShade, so the color follows
 * the forest's depth around the ring and the clearing alike. Made once.
 */
export function groundGeometry(): BufferGeometry {
  const n = Math.round((2 * GROUND_HALF) / GROUND_STEP);
  const position: number[] = [];
  const color: number[] = [];
  const shade = new Color();
  const at = (i: number) => -GROUND_HALF + i * GROUND_STEP;
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const [x, z] = [at(i), at(j)];
      position.push(x, 0, z);
      groundShade(forestDepth(x, z), shade);
      color.push(shade.r, shade.g, shade.b);
    }
  }
  const index: number[] = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const [cx, cz] = [at(i) + GROUND_STEP / 2, at(j) + GROUND_STEP / 2];
      if (Math.abs(cx) < HALF && Math.abs(cz) < HALF) continue;
      const a = j * (n + 1) + i;
      const b = a + 1;
      const c = a + n + 1;
      const d = c + 1;
      // Counter-clockwise seen from above (+y): x grows to the right and z toward the viewer.
      index.push(a, c, b, b, c, d);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(index);
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(position.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  return geometry;
}

/** A flat rectangle on the ground (y = 0), facing up. */
function groundRect(r: GroundRect): PlaneGeometry {
  const w = r.maxX - r.minX;
  const d = r.maxZ - r.minZ;
  return new PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(r.minX + w / 2, 0, r.minZ + d / 2);
}

/** `r` widened by `by` on every side. */
function widen(r: GroundRect, by: number): GroundRect {
  return { minX: r.minX - by, maxX: r.maxX + by, minZ: r.minZ - by, maxZ: r.maxZ + by };
}

/**
 * The meadow verge around the road and the parking lot: their rectangles widened by the edge band (EDGE_BAND), where
 * the scenery trees line the clearing, so the forest floor's dark green does not show between them. The road's part
 * runs from the apron's bottom edge to FOREST_HALF; the parts under the apron and the road are hidden by them.
 */
export function vergeGeometry(): BufferGeometry {
  const road = widen(ROAD, EDGE_BAND);
  return mergeGeometries([groundRect({ ...road, minZ: ROAD.minZ, maxZ: FOREST_HALF }), groundRect(widen(PARKING, EDGE_BAND))]);
}

/** Brightness of a crown's corners at its foot, its upper ring and its top: the lower part lies in the canopy's shade. */
const CROWN_SHADE_FOOT = 0.75;
const CROWN_SHADE_RING = 0.9;

/**
 * One canopy crown: a low-poly icosahedron (20 flat faces) stood on a corner, without the 5 faces around its bottom
 * corner, which would lie below its foot (the ground), so 15 triangles. Scaled to stand on y = 0
 * with its top at y = 1 and to reach 1 sideways; a crown's instance scales it to its radius and top. Vertex colors
 * darken it toward the foot. Made once.
 */
export function crownGeometry(): BufferGeometry {
  const ico = new IcosahedronGeometry(1, 0);
  // three's icosahedron has corners at (0, ±1, ±golden ratio) / their length: this turn takes one of them to the top,
  // leaving corner rings at y = ±1 / sqrt(5), 2 / sqrt(5) from the axis, and a corner at the bottom.
  const t = (1 + Math.sqrt(5)) / 2;
  ico.rotateX(Math.atan2(t, 1));
  const pos = ico.getAttribute('position');
  const kept: number[] = [];
  for (let f = 0; f < pos.count; f += 3) {
    const highest = Math.max(pos.getY(f), pos.getY(f + 1), pos.getY(f + 2));
    // The 5 bottom faces are the only ones whose highest corner is on the lower ring (y = -1 / sqrt(5)).
    if (highest < -0.4) continue;
    for (let v = f; v < f + 3; v++) kept.push(pos.getX(v), pos.getY(v), pos.getZ(v));
  }
  const ring = 1 / Math.sqrt(5);
  const reach = 2 / Math.sqrt(5);
  const position: number[] = [];
  const color: number[] = [];
  for (let i = 0; i < kept.length; i += 3) {
    const y = kept[i + 1]!;
    position.push(kept[i]! / reach, (y + ring) / (1 + ring), kept[i + 2]! / reach);
    const shade = y > 0.9 ? 1 : y > 0 ? CROWN_SHADE_RING : CROWN_SHADE_FOOT;
    color.push(shade, shade, shade);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
  geometry.computeVertexNormals();
  ico.dispose();
  return geometry;
}

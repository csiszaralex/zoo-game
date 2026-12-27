import { BufferGeometry, Color, Float32BufferAttribute, IcosahedronGeometry } from 'three';
import { YARDS, type EntranceYard } from './entranceLayout';
import { forestDepth } from './forestLayout';
import { outside, type Areas } from './sceneryLayout';
import { SEASON_LOOKS, meadowColor, type SeasonLook } from './season';
import { GRID_HALF } from './tiles';
import { FOREST_HALF } from './viewReach';

/** Below the grid tiles' top (y = 0) and the apron plane (Ground), so the ground around the grid shows only outside them. */
export const GROUND_Y = -0.02;

/** Spacing of the ground's vertex lattice (world units); it lines up with the grid's edge, so the grid's hole is exact. */
const GROUND_STEP = 1;
/** The ground reaches past FOREST_HALF to the next lattice line. */
export const GROUND_HALF = GRID_HALF + Math.ceil((FOREST_HALF - GRID_HALF) / GROUND_STEP) * GROUND_STEP;
/**
 * The ground's color by how deep a point lies in the forest (forestDepth): plain meadow up to MEADOW_DEPTH into the
 * canopy, then a linear blend to the season's forestEdge by EDGE_SHADE_DEPTH, and on to its dark
 * forestFloor by FLOOR_DEPTH, where the canopy is full and dense. So where the forest meets the meadow, the
 * edge band or the road and parking lot, the ground between and in front of its first crowns is the meadow itself.
 */
export const MEADOW_DEPTH = 3;
export const EDGE_SHADE_DEPTH = 5;
export const FLOOR_DEPTH = 7;

/** The ground color `depth` into the forest (forestDepth), written into `target`. */
export function groundShade(depth: number, target: Color, look: SeasonLook = SEASON_LOOKS.summer): Color {
  const meadow = meadowColor(look);
  const edge = new Color(look.forestEdge).multiplyScalar(look.groundLight);
  const floor = new Color(look.forestFloor);
  if (depth <= MEADOW_DEPTH) return target.copy(meadow);
  if (depth <= EDGE_SHADE_DEPTH) return target.copy(meadow).lerp(edge, (depth - MEADOW_DEPTH) / (EDGE_SHADE_DEPTH - MEADOW_DEPTH));
  return target.copy(edge).lerp(floor, Math.min(1, (depth - EDGE_SHADE_DEPTH) / (FLOOR_DEPTH - EDGE_SHADE_DEPTH)));
}

/**
 * The ground around the zoo that owns `areas` and has this `yard`: a square lattice of GROUND_STEP cells out to GROUND_HALF, without the
 * cells under its tiles, so no ground fragment is shaded under them. Each vertex carries its groundShade, so the color follows
 * the forest's depth around the ring and the clearing alike. Made once for every set of areas, yard and season.
 */
export function groundGeometry(areas: Areas = [], yard: EntranceYard = YARDS.apron, look: SeasonLook = SEASON_LOOKS.summer): BufferGeometry {
  const n = Math.round((2 * GROUND_HALF) / GROUND_STEP);
  const position: number[] = [];
  const color: number[] = [];
  const shade = new Color();
  const at = (i: number) => -GROUND_HALF + i * GROUND_STEP;
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const [x, z] = [at(i), at(j)];
      position.push(x, 0, z);
      groundShade(forestDepth(x, z, areas, yard), shade, look);
      color.push(shade.r, shade.g, shade.b);
    }
  }
  const index: number[] = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const [cx, cz] = [at(i) + GROUND_STEP / 2, at(j) + GROUND_STEP / 2];
      if (outside(cx, cz, areas) < 0) continue;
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

/** Brightness of a crown's corners at its foot, its upper ring and its top: the lower part lies in the canopy's shade. */
const CROWN_SHADE_FOOT = 0.75;
const CROWN_SHADE_RING = 0.9;
/** The same of a crown under snow, over a snow-white instance colour: its lower part keeps the green of an evergreen. */
const SNOWY_FOOT = [0.13, 0.27, 0.18] as const;
const SNOWY_RING = [0.3, 0.5, 0.38] as const;

/**
 * One canopy crown: a low-poly icosahedron (20 flat faces) stood on a corner, without the 5 faces around its bottom
 * corner, which would lie below its foot (the ground), so 15 triangles. Scaled to stand on y = 0
 * with its top at y = 1 and to reach 1 sideways; a crown's instance scales it to its radius and top. Vertex colors
 * darken it toward the foot, or leave snow on its top only (`snow`). Made once for each.
 */
export function crownGeometry(snow = false): BufferGeometry {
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
    if (snow) color.push(...(y > 0.9 ? [1, 1, 1] : y > 0 ? SNOWY_RING : SNOWY_FOOT));
    else {
      const shade = y > 0.9 ? 1 : y > 0 ? CROWN_SHADE_RING : CROWN_SHADE_FOOT;
      color.push(shade, shade, shade);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
  geometry.computeVertexNormals();
  ico.dispose();
  return geometry;
}

import { CatmullRomCurve3, Vector3 } from 'three';
import { LANDSCAPE_SIZE, getArea, type AreaId } from '../data';
import { WATER_PROPS, WATER_Y } from './habitatProps';
import type { PropPlacement } from './PropInstances';
import { propDef } from './props';
import { GRID_HALF } from './tiles';

// What stands on the landscape features of the areas (AreaDef.landscape): the bays of the brook, old trees, rocks.

/** How far a floating model is lifted out of the water: lily_large lies deep, and deeper the larger it is. */
const FLOAT_LIFT = 0.045;

/** A model of a feature: its place from the feature's centre, its size as a factor of its PROPS scale, and its turn. */
interface Piece {
  kind: string;
  x: number;
  z: number;
  size: number;
  rotY: number;
}
const piece = (kind: string, x: number, z: number, size: number, rotY = 0): Piece => ({ kind, x, z, size, rotY });

/** The feature's models by area; the second feature of an area is the first one mirrored front to back. */
const PIECES: Readonly<Record<AreaId, readonly Piece[]>> = {
  // The pond (BAYS) fills the middle and the left: the plants stand on the other bank and in the corners.
  brook: [
    piece('lily_large', -0.1, 0.3, 1.4, 0.4),
    piece('lily_large', 0.18, -0.2, 1.1, 2.1),
    piece('plant_flatTall', 0.72, -0.35, 1.1, 0.3),
    piece('plant_flatTall', 0.62, 0.5, 0.9, 1.7),
    piece('plant_bushDetailed', 0.75, 0.78, 0.8, 0.9),
    piece('rock_largeA', 0.55, -0.78, 0.7, 0.5),
    piece('flower_purpleA', 0.82, 0.12, 1.1),
  ],
  oldForest: [
    piece('tree_oak_dark', -0.25, -0.25, 1.75, 0.6),
    piece('tree_default_dark', 0.6, 0.45, 1.5, 2.2),
    piece('stump_oldTall', -0.62, 0.62, 0.9, 1.1),
    piece('mushroom_redGroup', -0.25, 0.75, 1.3, 0.4),
    piece('mushroom_redTall', 0.72, -0.5, 1, 2),
    piece('plant_bushDetailed', 0.68, -0.76, 0.8, 1.4),
  ],
  hilltop: [
    piece('rock_largeC', -0.2, 0.1, 1.35, 0.4),
    piece('rock_tallC', -0.35, -0.55, 1.9, 0.9),
    piece('rock_tallI', 0.35, -0.45, 1.5, 2.3),
    piece('rock_tallG', 0.68, 0.3, 1, 1.2),
    piece('plant_bushDetailed', 0.62, 0.74, 0.75, 0.3),
    piece('flower_yellowA', -0.75, 0.75, 1.2),
  ],
};

/** The models of the landscape of the zoo that owns `areas`, grouped by prop kind for PropGroups. */
export function landscapeProps(areas: readonly AreaId[]): Map<string, PropPlacement[]> {
  const props = new Map<string, PropPlacement[]>();
  for (const id of areas) {
    getArea(id).landscape.forEach((f, i) => {
      const [cx, cz] = [f.x + LANDSCAPE_SIZE / 2 - GRID_HALF, f.y + LANDSCAPE_SIZE / 2 - GRID_HALF];
      for (const p of PIECES[id]) {
        const list = props.get(p.kind) ?? [];
        list.push({ pos: [cx + p.x, WATER_PROPS.has(p.kind) ? WATER_Y + FLOAT_LIFT : 0, cz + (i % 2 === 0 ? p.z : -p.z)], rotY: p.rotY + i, scale: propDef(p.kind).scale * p.size });
        props.set(p.kind, list);
      }
    });
  }
  return props;
}

/** A point along the middle of the brook, how far it reaches to each side there, and its distance from the start. */
export interface BrookPoint {
  x: number;
  z: number;
  half: number;
  along: number;
}

/** The sandy bank reaches this much farther than the water, on each side. */
export const BROOK_BANK = 0.12;
/**
 * The brook's course [x, z, half width]: out of the forest behind, down along the outside of its area, touching both
 * bays (BAYS), and back into the forest.
 */
const BROOK_COURSE: readonly (readonly [number, number, number])[] = [
  [-19, -13, 0.3],
  [-15, -10.2, 0.32],
  [-12.4, -7.4, 0.34],
  [-10.95, -4.5, 0.38],
  [-11.5, -1.5, 0.34],
  [-10.95, 1.5, 0.38],
  [-12, 4.6, 0.34],
  [-14, 7.6, 0.32],
  [-19, 11, 0.3],
];
const BROOK_SAMPLES = 120;

/** The brook, sampled evenly from its start to its end. */
export const BROOK: readonly BrookPoint[] = (() => {
  // The half width rides along as the curve's y, so it changes as smoothly as the course.
  const curve = new CatmullRomCurve3(BROOK_COURSE.map(([x, z, half]) => new Vector3(x, half, z)), false, 'centripetal');
  const length = curve.getLength();
  return Array.from({ length: BROOK_SAMPLES + 1 }, (_, i) => {
    const p = curve.getPointAt(i / BROOK_SAMPLES);
    return { x: p.x, z: p.z, half: p.y, along: (i / BROOK_SAMPLES) * length };
  });
})();

/** A bay: a pond on a landscape feature of the brook's area, open to the brook on its left. */
export interface Bay {
  x: number;
  z: number;
  radius: number;
}
export const BAYS: readonly Bay[] = getArea('brook').landscape.map((f) => ({
  x: f.x + LANDSCAPE_SIZE / 2 - GRID_HALF - 0.3,
  z: f.y + LANDSCAPE_SIZE / 2 - GRID_HALF,
  radius: 0.85,
}));

/** Whether something reaching `radius` around (x, z) stands clear of the brook and its banks; always where the brook's area is not bought. */
export function offBrook(x: number, z: number, radius: number, areas: readonly AreaId[]): boolean {
  return !areas.includes('brook') || BROOK.every((p) => Math.hypot(p.x - x, p.z - z) >= p.half + BROOK_BANK + radius);
}

/** The left and right edge of the brook widened by `extra`, point by point: [x, z] pairs across its course. */
export function brookEdges(extra: number): { left: [number, number]; right: [number, number]; along: number }[] {
  return BROOK.map((p, i) => {
    const a = BROOK[Math.max(0, i - 1)]!;
    const b = BROOK[Math.min(BROOK.length - 1, i + 1)]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const [nx, nz] = [(-(b.z - a.z) / len) * (p.half + extra), ((b.x - a.x) / len) * (p.half + extra)];
    return { left: [p.x - nx, p.z - nz], right: [p.x + nx, p.z + nz], along: p.along };
  });
}

import { Color, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { GRID_SIZE } from '../data';
import { EDGE_BAND, PARKING, ROAD } from './entranceLayout';
import {
  EDGE_SHADE_DEPTH,
  FLOOR_DEPTH,
  GROUND_HALF,
  MEADOW_DEPTH,
  crownGeometry,
  groundGeometry,
  groundShade,
  vergeGeometry,
} from './forestGeometry';
import { forestDepth } from './forestLayout';
import { PALETTE } from './palette';
import { FOREST_HALF } from './viewReach';

describe('crownGeometry', () => {
  const crown = crownGeometry();
  const pos = crown.getAttribute('position');

  it('is 15 flat triangles standing on y = 0, 1 tall and reaching 1 sideways', () => {
    expect(crown.index).toBeNull();
    expect(pos.count / 3).toBe(15);
    crown.computeBoundingBox();
    const box = crown.boundingBox!;
    expect(box.min.y).toBeCloseTo(0, 6);
    expect(box.max.y).toBeCloseTo(1, 6);
    let reach = 0;
    for (let i = 0; i < pos.count; i++) reach = Math.max(reach, Math.hypot(pos.getX(i), pos.getZ(i)));
    expect(reach).toBeCloseTo(1, 6);
  });

  it('faces outward on every triangle, so none is culled from outside', () => {
    const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
    for (let f = 0; f < pos.count; f += 3) {
      a.fromBufferAttribute(pos, f);
      b.fromBufferAttribute(pos, f + 1);
      c.fromBufferAttribute(pos, f + 2);
      const normal = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a));
      const center = a.clone().add(b).add(c).divideScalar(3).sub(new Vector3(0, 0.5, 0));
      expect(normal.dot(center)).toBeGreaterThan(0);
    }
  });
});

const colorDistance = (a: Color, b: Color) => Math.max(Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b));

describe('groundShade', () => {
  const meadow = new Color(PALETTE.meadow);
  const edge = new Color(PALETTE.forestEdge);
  const floor = new Color(PALETTE.forestFloor);
  const shade = (d: number) => groundShade(d, new Color());

  it('is the meadow for the first units into the forest, then the edge green, and the dark floor only deep inside', () => {
    for (const d of [-3, 0, 1, 2, MEADOW_DEPTH]) expect(colorDistance(shade(d), meadow), `${d}`).toBeLessThan(1e-9);
    expect(colorDistance(shade(EDGE_SHADE_DEPTH), edge)).toBeLessThan(1e-9);
    expect(colorDistance(shade(FLOOR_DEPTH), floor)).toBeLessThan(1e-9);
    expect(colorDistance(shade(FLOOR_DEPTH + 10), floor)).toBeLessThan(1e-9);
    // Darkening steadily inward past MEADOW_DEPTH, and not yet the floor before FLOOR_DEPTH.
    const lum = (c: Color) => c.r + c.g + c.b;
    for (let d = MEADOW_DEPTH; d < FLOOR_DEPTH; d += 0.25) expect(lum(shade(d + 0.25))).toBeLessThan(lum(shade(d)));
    expect(colorDistance(shade(FLOOR_DEPTH - 1), floor)).toBeGreaterThan(0.01);
    expect(MEADOW_DEPTH).toBeGreaterThanOrEqual(3);
    expect(FLOOR_DEPTH).toBeGreaterThanOrEqual(6);
    // The edge green is only a little darker than the meadow (in linear color, about three quarters of its sum).
    expect(lum(edge)).toBeGreaterThan(lum(meadow) * 0.7);
  });
});

describe('groundGeometry', () => {
  const ground = groundGeometry();
  const pos = ground.getAttribute('position');
  const color = ground.getAttribute('color');
  const used = [...new Set(Array.from(ground.index!.array))];

  it('reaches past FOREST_HALF, faces up and leaves the grid open', () => {
    let farthest = 0;
    let nearest = Infinity;
    for (const i of used) {
      const d = Math.max(Math.abs(pos.getX(i)), Math.abs(pos.getZ(i)));
      farthest = Math.max(farthest, d);
      nearest = Math.min(nearest, d);
    }
    expect(farthest).toBe(GROUND_HALF);
    expect(GROUND_HALF).toBeGreaterThanOrEqual(FOREST_HALF);
    expect(nearest).toBeCloseTo(GRID_SIZE / 2, 6);
    // No triangle lies over the grid.
    const index = ground.index!.array;
    for (let t = 0; t < index.length; t += 3) {
      const cx = (pos.getX(index[t]!) + pos.getX(index[t + 1]!) + pos.getX(index[t + 2]!)) / 3;
      const cz = (pos.getZ(index[t]!) + pos.getZ(index[t + 1]!) + pos.getZ(index[t + 2]!)) / 3;
      expect(Math.abs(cx) >= GRID_SIZE / 2 || Math.abs(cz) >= GRID_SIZE / 2).toBe(true);
    }
    const normal = ground.getAttribute('normal');
    for (const i of used) expect(normal.getY(i)).toBe(1);
    // Up-facing triangles: counter-clockwise seen from above.
    const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
    for (let t = 0; t < Math.min(index.length, 600); t += 3) {
      a.fromBufferAttribute(pos, index[t]!);
      b.fromBufferAttribute(pos, index[t + 1]!);
      c.fromBufferAttribute(pos, index[t + 2]!);
      expect(new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a)).y).toBeGreaterThan(0);
    }
  });

  it('colors every vertex by its depth in the forest: meadow near every edge, the dark floor only deep inside', () => {
    const meadow = new Color(PALETTE.meadow);
    const floor = new Color(PALETTE.forestFloor);
    let edges = 0;
    let edgesOff = 0;
    let deep = 0;
    let shallowestFloor = Infinity;
    for (const i of used) {
      const [x, z] = [pos.getX(i), pos.getZ(i)];
      const c = new Color(color.getX(i), color.getY(i), color.getZ(i));
      const depth = forestDepth(x, z);
      expect(colorDistance(c, groundShade(depth, new Color()))).toBeLessThan(1e-6);
      if (depth <= MEADOW_DEPTH) {
        edgesOff = Math.max(edgesOff, colorDistance(c, meadow));
        edges++;
      }
      if (colorDistance(c, floor) < 1e-6) {
        shallowestFloor = Math.min(shallowestFloor, depth);
        deep++;
      }
    }
    expect(edges).toBeGreaterThan(100);
    expect(edgesOff).toBeLessThan(1e-6);
    // The full dark floor shows only FLOOR_DEPTH or more into the forest: beside the ring, the edge band and the clearing it is green.
    expect(deep).toBeGreaterThan(1000);
    expect(shallowestFloor).toBeGreaterThanOrEqual(FLOOR_DEPTH);
    // Beside the parking lot (its sides and its corners) and the road, up to MEADOW_DEPTH past the edge band, the
    // ground is the meadow itself.
    const past = EDGE_BAND + MEADOW_DEPTH - 0.1;
    const corner = Math.SQRT1_2 * past;
    for (const [x, z] of [
      [PARKING.minX - past, (PARKING.minZ + PARKING.maxZ) / 2],
      [(PARKING.minX + PARKING.maxX) / 2, PARKING.maxZ + past],
      [PARKING.minX - corner, PARKING.maxZ + corner],
      [PARKING.minX - corner, PARKING.minZ - corner],
      [ROAD.maxX + past, 30],
      [ROAD.minX - past, 30],
    ] as const) {
      expect(forestDepth(x, z), `${x}, ${z}`).toBeLessThanOrEqual(MEADOW_DEPTH);
      expect(colorDistance(groundShade(forestDepth(x, z), new Color()), meadow)).toBeLessThan(1e-9);
    }
  });

  it('lays the meadow verge under the edge band of the road, out to the forest edge, and of the parking lot', () => {
    const verge = vergeGeometry();
    verge.computeBoundingBox();
    const box = verge.boundingBox!;
    expect(box.min.x).toBeCloseTo(PARKING.minX - EDGE_BAND, 4);
    expect(box.max.x).toBeCloseTo(ROAD.maxX + EDGE_BAND, 4);
    expect(box.min.z).toBeCloseTo(PARKING.minZ - EDGE_BAND, 4);
    expect(box.max.z).toBeCloseTo(FOREST_HALF, 4);
    expect(box.max.y).toBeCloseTo(0, 6);
  });
});

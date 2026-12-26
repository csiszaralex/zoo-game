import { describe, expect, it } from 'vitest';
import { AREA_DEPTH, AREA_IDS } from '../data';
import { EDGE_BAND, ENTRANCE_X, clearingDistance } from './entranceLayout';
import {
  CANOPY_FULL,
  CANOPY_START,
  CLEARING_FULL,
  CROWN_RADIUS_MAX,
  CROWN_TOP_MAX,
  CROWN_SHRINK,
  CROWN_TOP_MIN,
  FOREST_CHUNKS,
  forestChunks,
  forestLayout,
  type CrownPiece,
} from './forestLayout';
import { hidesClearing, hidesZoo, outside } from './sceneryLayout';
import { GRID_HALF } from './tiles';
import { alongView, panBounds } from './view';
import { FOREST_HALF, VIEW_REACH, seenFromSomeView } from './viewReach';

/** The crowns bucketed by 1-unit cells, for quick nearest-crown lookups. */
function crownGrid(crowns: readonly CrownPiece[]) {
  const cells = new Map<string, CrownPiece[]>();
  const key = (x: number, z: number) => `${Math.floor(x)},${Math.floor(z)}`;
  for (const c of crowns) {
    const k = key(c.x, c.z);
    const list = cells.get(k) ?? [];
    list.push(c);
    cells.set(k, list);
  }
  return (x: number, z: number): CrownPiece[] => {
    const near: CrownPiece[] = [];
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) near.push(...(cells.get(key(x + dx, z + dz)) ?? []));
    return near;
  };
}

describe('forestLayout', () => {
  const crowns = forestLayout();

  it('is the same on every call', () => {
    expect(forestLayout()).toEqual(crowns);
  });

  it('lists the crowns nearest the camera first, so the depth test rejects the hidden parts of the later ones', () => {
    for (let i = 1; i < crowns.length; i++) {
      expect(alongView(crowns[i]!.x, crowns[i]!.z)).toBeLessThanOrEqual(alongView(crowns[i - 1]!.x, crowns[i - 1]!.z));
    }
  });

  it('splits the crowns into chunks that keep every crown once, in the same order, each within its square', () => {
    const chunks = forestChunks(crowns);
    expect(chunks.length).toBeLessThanOrEqual(FOREST_CHUNKS * FOREST_CHUNKS);
    expect(chunks.flat().length).toBe(crowns.length);
    expect(new Set(chunks.flat()).size).toBe(crowns.length);
    const size = (2 * FOREST_HALF) / FOREST_CHUNKS;
    for (const chunk of chunks) {
      expect(chunk.length).toBeGreaterThan(0);
      const index = chunk.map((c) => crowns.indexOf(c));
      for (let i = 1; i < index.length; i++) expect(index[i]).toBeGreaterThan(index[i - 1]!);
      const xs = chunk.map((c) => Math.floor((c.x + FOREST_HALF) / size));
      const zs = chunk.map((c) => Math.floor((c.z + FOREST_HALF) / size));
      // Crowns jittered just past the forest's edge fall in the edge chunk.
      const clamp = (v: number) => Math.min(FOREST_CHUNKS - 1, Math.max(0, v));
      expect(new Set(xs.map(clamp)).size).toBe(1);
      expect(new Set(zs.map(clamp)).size).toBe(1);
    }
  });

  it('stays cheap: a few thousand crowns of 15 triangles', () => {
    expect(crowns.length).toBeGreaterThan(3000);
    expect(crowns.length * 15).toBeLessThan(75_000);
  });

  it('regression guard: hides no part of the zoo from the camera (the hidesZoo predicate that builds the layout; its maths is tested in sceneryLayout.test.ts)', () => {
    for (const c of crowns) expect(hidesZoo(c.x, c.z, c.top, c.radius), `${c.x}, ${c.z}`).toBe(false);
    // In front of the zoo the canopy is there, only lowered.
    const front = crowns.filter((c) => c.x > GRID_HALF && Math.abs(c.z) < GRID_HALF && outside(c.x, c.z) < CANOPY_FULL);
    expect(front.length).toBeGreaterThan(5);
  });

  it('starts inside the scenery ring and keeps every crown wholly behind the edge band of the road and the parking lot', () => {
    for (const c of crowns) {
      expect(outside(c.x, c.z)).toBeGreaterThanOrEqual(CANOPY_START);
      expect(clearingDistance(c.x, c.z) - c.radius, `${c.x}, ${c.z}`).toBeGreaterThanOrEqual(EDGE_BAND);
    }
    // The road runs through the forest out of every view: forest on both sides of it right up to the farthest seen ground (no area widens the view on the entrance's side).
    for (const side of [-1, 1]) {
      const beside = crowns.filter((c) => c.z > VIEW_REACH - AREA_DEPTH - 3 && Math.sign(c.x - ENTRANCE_X) === side && Math.abs(c.x - ENTRANCE_X) < 4);
      expect(beside.length, `side ${side}`).toBeGreaterThan(3);
    }
  });

  it('puts no lone crown beside the road or the parking lot, and lowers one there only for the clearing', () => {
    const near = crownGrid(crowns);
    const beside = crowns.filter((c) => clearingDistance(c.x, c.z) - EDGE_BAND - c.radius < CLEARING_FULL);
    expect(beside.length).toBeGreaterThan(50);
    for (const c of beside) {
      expect(outside(c.x, c.z), `${c.x}, ${c.z}`).toBeGreaterThanOrEqual(CANOPY_FULL);
      // Full height, or lowered (one step above it would hide part of the clearing).
      expect(c.top >= CROWN_TOP_MIN || hidesClearing(c.x, c.z, c.top + CROWN_SHRINK, c.radius), `${c.x}, ${c.z}`).toBe(true);
      // At least two neighbours within about a crown's diameter.
      const neighbours = near(c.x, c.z).filter((o) => o !== c && Math.hypot(o.x - c.x, o.z - c.z) < 1.6);
      expect(neighbours.length, `${c.x}, ${c.z}`).toBeGreaterThanOrEqual(2);
    }
  });

  it('rises from a sparse, low inner edge to the full canopy, so it does not stand as a wall behind the ring', () => {
    const band = (lo: number, hi: number) => crowns.filter((c) => outside(c.x, c.z) >= lo && outside(c.x, c.z) < hi && c.x < -GRID_HALF);
    const inner = band(CANOPY_START, CANOPY_START + 0.8);
    const full = band(CANOPY_FULL, CANOPY_FULL + 0.8);
    const meanTop = (list: CrownPiece[]) => list.reduce((s, c) => s + c.top, 0) / list.length;
    expect(inner.length).toBeLessThan(full.length * 0.7);
    expect(meanTop(inner)).toBeLessThan(meanTop(full) * 0.75);
  });

  it.each([[[]], [[...AREA_IDS]]])('covers the seen forest densely, with no hole wider than a crown (areas: %j)', (areas) => {
    const near = crownGrid(forestLayout(areas));
    const pan = panBounds(areas);
    let points = 0;
    let covered = 0;
    let widestGap = 0;
    for (let x = -FOREST_HALF; x <= FOREST_HALF; x += 0.5) {
      for (let z = -FOREST_HALF; z <= FOREST_HALF; z += 0.5) {
        // The full canopy: seen, past CANOPY_FULL, clear of the clearing's edge, and where a full crown could stand nearby.
        if (!seenFromSomeView(x, z, 0, pan) || outside(x, z, areas) < CANOPY_FULL) continue;
        if (clearingDistance(x, z) < EDGE_BAND + 3 * CROWN_RADIUS_MAX) continue;
        if (hidesZoo(x, z, CROWN_TOP_MAX, 3 * CROWN_RADIUS_MAX, areas)) continue;
        points++;
        let nearest = Infinity;
        let hit = false;
        for (const c of near(x, z)) {
          const d = Math.hypot(x - c.x, z - c.z);
          nearest = Math.min(nearest, d);
          if (d <= c.radius) hit = true;
        }
        if (hit) covered++;
        widestGap = Math.max(widestGap, nearest);
      }
    }
    expect(points).toBeGreaterThan(10_000);
    // Seen straight from above about 90 % of the ground is under a crown; from the camera's angle the crowns' height
    // covers more. No point lies more than about a crown's diameter from a crown's center.
    expect(covered / points).toBeGreaterThan(0.85);
    expect(widestGap).toBeLessThan(1.1);
  });
});

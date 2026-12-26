import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Mesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { AREA_DEPTH, AREA_IDS, type AreaId } from '../data';
import { CAR_REACH, CAR_TOP, EDGE_BAND, ROAD, clearingDistance, parkingStalls } from './entranceLayout';
import { forestLayout } from './forestLayout';
import { PROPS } from './props';
import {
  EDGE_GAP,
  SCENERY_OUTER,
  SCENERY_PROPS,
  TALL_HEIGHT,
  TALL_REACH,
  clearance,
  hidesZoo,
  inSceneryRing,
  outside,
  sceneryLayout,
} from './sceneryLayout';
import { GRID_HALF, areaRect } from './tiles';
import { CAMERA_AZIMUTH, CAMERA_ELEVATION } from './view';
import { VIEW_REACH } from './viewReach';

describe('sceneryLayout', () => {
  it('is the same on every call', () => {
    expect(sceneryLayout()).toEqual(sceneryLayout());
  });

  it('puts every model in the ring or in the edge band of the road and the parking lot, its reach off the clearing', () => {
    const props = sceneryLayout();
    let ring = 0;
    let edge = 0;
    let farthestEdge = 0;
    for (const [kind, pieces] of props) {
      const sp = SCENERY_PROPS.find((s) => s.kind === kind);
      if (!sp) throw new Error(`No scenery prop ${kind}`);
      for (const p of pieces) {
        const [x, , z] = p.pos;
        const d = clearingDistance(x, z);
        const inEdge = d < EDGE_BAND && clearance(x, z) >= 0 && d - sp.rawReach * p.scale >= EDGE_GAP;
        expect(inSceneryRing(x, z) || inEdge, `${kind} at ${x}, ${z}`).toBe(true);
        // No model reaches onto the road or the parking lot.
        expect(d - sp.rawReach * p.scale, `${kind} at ${x}, ${z}`).toBeGreaterThanOrEqual(EDGE_GAP);
        if (inEdge) {
          edge++;
          farthestEdge = Math.max(farthestEdge, z);
        } else ring++;
      }
    }
    // Every kind is used, the ring is densely filled (the front of the forest behind it), and the edge band lines the
    // road out of every view: on that side no area widens it.
    expect([...props.keys()].sort()).toEqual(SCENERY_PROPS.map((p) => p.kind).sort());
    expect(ring).toBeGreaterThan(300);
    expect(edge).toBeGreaterThan(100);
    expect(farthestEdge).toBeGreaterThan(VIEW_REACH - AREA_DEPTH);
  });

  it('hides no part of the zoo from the camera: trees as tall as the tallest, the rest at their own size', () => {
    const props = sceneryLayout();
    let trees = 0;
    for (const [kind, pieces] of props) {
      const sp = SCENERY_PROPS.find((p) => p.kind === kind);
      const def = PROPS[kind];
      if (!sp || !def) throw new Error(`No scenery prop ${kind}`);
      for (const p of pieces) {
        const [x, , z] = p.pos;
        const [h, r] = sp.tall ? [TALL_HEIGHT, TALL_REACH] : [def.rawHeight * p.scale, sp.rawReach * p.scale];
        expect(hidesZoo(x, z, h, r), `${kind} at ${x}, ${z}`).toBe(false);
        if (sp.tall) trees++;
      }
    }
    expect(trees).toBeGreaterThan(150);
  });

  it('measures the cover of a tall thing along the camera view, only on the camera side', () => {
    // A thing on the +x side, level with the grid center, hides the grid until its top's cover (height / tan of the
    // camera elevation, along the view's x share) plus its reach clears the edge.
    const clear = GRID_HALF + TALL_REACH + (TALL_HEIGHT / Math.tan(CAMERA_ELEVATION)) * Math.sin(CAMERA_AZIMUTH);
    expect(hidesZoo(clear + 0.01, 0, TALL_HEIGHT, TALL_REACH)).toBe(false);
    expect(hidesZoo(clear - 0.01, 0, TALL_HEIGHT, TALL_REACH)).toBe(true);
    // Behind the zoo the same tree right next to the edge hides nothing.
    expect(hidesZoo(-GRID_HALF - TALL_REACH - 0.01, 0, TALL_HEIGHT, TALL_REACH)).toBe(false);
    expect(hidesZoo(0, -GRID_HALF - TALL_REACH - 0.01, TALL_HEIGHT, TALL_REACH)).toBe(false);
  });

  it('knows the reach of each scenery model from its file', async () => {
    for (const sp of SCENERY_PROPS) {
      const def = PROPS[sp.kind];
      if (!def) throw new Error(`No prop ${sp.kind}`);
      const buf = readFileSync(join(process.cwd(), 'public', def.url));
      const gltf = await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, '');
      gltf.scene.updateMatrixWorld(true);
      let reach = 0;
      const v = new Vector3();
      gltf.scene.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        const pos = o.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          reach = Math.max(reach, Math.hypot(v.x, v.z));
        }
      });
      expect(reach, sp.kind).toBeLessThanOrEqual(sp.rawReach);
    }
  });

  describe('around the areas bought', () => {
    const SETS: AreaId[][] = [['brook'], ['oldForest'], ['hilltop'], [...AREA_IDS]];

    it.each(SETS.map((s) => [s.join(' + '), s] as const))('%s: nothing stands on them or hides them', (_, areas) => {
      for (const [kind, pieces] of sceneryLayout(areas)) {
        const sp = SCENERY_PROPS.find((p) => p.kind === kind)!;
        const def = PROPS[kind]!;
        for (const { pos: [x, , z], scale } of pieces) {
          const [h, r] = sp.tall ? [TALL_HEIGHT, TALL_REACH] : [def.rawHeight * scale, sp.rawReach * scale];
          expect(hidesZoo(x, z, h, r, areas), `${kind} at ${x}, ${z}`).toBe(false);
        }
      }
      for (const c of forestLayout(areas)) expect(hidesZoo(c.x, c.z, c.top, c.radius, areas), `${c.x}, ${c.z}`).toBe(false);
      // Nor do the cars in the parking lot.
      for (const s of parkingStalls()) expect(hidesZoo(s.x, s.z, CAR_TOP, CAR_REACH, areas)).toBe(false);
    });

    it('buying one leaves the forest away from it as it was', () => {
      const far = (areas: AreaId[]) => forestLayout(areas).filter((c) => c.x > GRID_HALF + 6);
      expect(far(['brook'])).toEqual(far([]));
      expect(far([]).length).toBeGreaterThan(100);
    });

    it('measures the distance from the nearer of the plot and the areas', () => {
      const { minX } = areaRect('brook');
      expect(outside(minX - 1, 0, ['brook'])).toBeCloseTo(1);
      expect(outside(minX - 1, 0)).toBeCloseTo(4);
      expect(outside(minX + 1, 0, ['brook'])).toBeLessThan(0);
    });
  });

  it('leaves the grid and the apron row free', () => {
    expect(inSceneryRing(0, 0)).toBe(false);
    expect(inSceneryRing(GRID_HALF - 0.1, 0)).toBe(false);
    expect(inSceneryRing(0, GRID_HALF + 0.9)).toBe(false);
    expect(inSceneryRing(GRID_HALF + 1, 0)).toBe(true);
    expect(inSceneryRing(GRID_HALF + SCENERY_OUTER + 0.1, 0)).toBe(false);
    // The road below the entrance and its edge band are not the ring's.
    expect(inSceneryRing(0, GRID_HALF + 3)).toBe(false);
    expect(inSceneryRing(ROAD.maxX + EDGE_BAND - 0.1, GRID_HALF + 3)).toBe(false);
  });
});

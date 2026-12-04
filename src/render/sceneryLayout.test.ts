import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Mesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { GRID_SIZE } from '../data';
import { EDGE_BAND, ROAD, clearingDistance } from './entranceLayout';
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
  sceneryLayout,
} from './sceneryLayout';
import { CAMERA_AZIMUTH, CAMERA_ELEVATION } from './view';
import { VIEW_REACH } from './viewReach';

const HALF = GRID_SIZE / 2;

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
    // road out of every view.
    expect([...props.keys()].sort()).toEqual(SCENERY_PROPS.map((p) => p.kind).sort());
    expect(ring).toBeGreaterThan(300);
    expect(edge).toBeGreaterThan(100);
    expect(farthestEdge).toBeGreaterThan(VIEW_REACH);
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
    const clear = HALF + TALL_REACH + (TALL_HEIGHT / Math.tan(CAMERA_ELEVATION)) * Math.sin(CAMERA_AZIMUTH);
    expect(hidesZoo(clear + 0.01, 0, TALL_HEIGHT, TALL_REACH)).toBe(false);
    expect(hidesZoo(clear - 0.01, 0, TALL_HEIGHT, TALL_REACH)).toBe(true);
    // Behind the zoo the same tree right next to the edge hides nothing.
    expect(hidesZoo(-HALF - TALL_REACH - 0.01, 0, TALL_HEIGHT, TALL_REACH)).toBe(false);
    expect(hidesZoo(0, -HALF - TALL_REACH - 0.01, TALL_HEIGHT, TALL_REACH)).toBe(false);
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

  it('leaves the grid and the apron row free', () => {
    const half = HALF;
    expect(inSceneryRing(0, 0)).toBe(false);
    expect(inSceneryRing(half - 0.1, 0)).toBe(false);
    expect(inSceneryRing(0, half + 0.9)).toBe(false);
    expect(inSceneryRing(half + 1, 0)).toBe(true);
    expect(inSceneryRing(half + SCENERY_OUTER + 0.1, 0)).toBe(false);
    // The road below the entrance and its edge band are not the ring's.
    expect(inSceneryRing(0, half + 3)).toBe(false);
    expect(inSceneryRing(ROAD.maxX + EDGE_BAND - 0.1, half + 3)).toBe(false);
  });
});

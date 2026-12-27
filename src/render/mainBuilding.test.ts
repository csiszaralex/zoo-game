import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Mesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { MAIN_BUILDING_LEVELS } from '../data';
import { CAR, CAR_TOP, ENTRANCE_X } from './entranceLayout';
import { MAIN_BUILDING_STAGES, mainBuildingAt, type MainBuildingStage } from './mainBuilding';
import { propDef } from './props';
import { GRID_HALF, tileCenter, worldToTile, type GroundRect } from './tiles';
import { COS_A, coverOf } from './view';

/** Every vertex of a stage's model where it stands in the world. */
async function vertices({ prop, at }: MainBuildingStage): Promise<Vector3[]> {
  const { url, scale } = propDef(prop);
  const buf = readFileSync(join(process.cwd(), 'public', url));
  const { scene } = await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, '');
  scene.scale.setScalar(scale);
  scene.position.set(at[0], 0, at[1]);
  scene.updateMatrixWorld(true);
  const points: Vector3[] = [];
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const position = o.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) points.push(new Vector3().fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld));
  });
  return points;
}
const inside = (p: Vector3, r: GroundRect) => p.x > r.minX && p.x < r.maxX && p.z > r.minZ && p.z < r.maxZ;

describe('the main building', () => {
  it('grows at its levels', () => {
    expect(MAIN_BUILDING_STAGES.map((s) => s.level)).toEqual([...MAIN_BUILDING_LEVELS]);
    expect([1, 9, 10, 24, 25, 39, 40, 80].map((level) => MAIN_BUILDING_STAGES.indexOf(mainBuildingAt(level)))).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });

  it('stands on tiles outside the plot', () => {
    for (const { prop, tiles } of MAIN_BUILDING_STAGES) {
      expect(tiles.length, prop).toBeGreaterThan(0);
      for (const t of tiles) {
        const [x, , z] = tileCenter(t.x, t.y);
        expect(worldToTile(x, z), prop).toBeNull();
      }
    }
  });

  it('hides less than the bottom two rows of the plot', async () => {
    for (const stage of MAIN_BUILDING_STAGES) {
      const hidden = (await vertices(stage)).map((p) => p.z - coverOf(p.y) * COS_A);
      expect(Math.min(...hidden), stage.prop).toBeGreaterThan(GRID_HALF - 2);
    }
  });

  it('keeps out of the parking lot, and the larger ones to the ground kept free for them', async () => {
    for (const stage of MAIN_BUILDING_STAGES) {
      const points = await vertices(stage);
      expect(points.filter((p) => inside(p, stage.yard.parking)), stage.prop).toEqual([]);
      const outside = points.filter((p) => !stage.yard.building.some((r) => inside(p, r)));
      expect(stage.level > 1 ? outside : [], stage.prop).toEqual([]);
    }
  });

  it('a car fits through on the road under the two largest, and the others leave the road free', async () => {
    const lowest: number[] = [];
    for (const stage of MAIN_BUILDING_STAGES) {
      const over = (await vertices(stage)).filter((p) => Math.abs(p.x - ENTRANCE_X) < CAR.width / 2 + 0.05);
      lowest.push(Math.min(...over.map((p) => p.y)));
    }
    expect(lowest.slice(0, 2)).toEqual([Infinity, Infinity]);
    for (const y of lowest.slice(2)) {
      expect(y).toBeGreaterThan(CAR_TOP);
      expect(y).toBeLessThan(Infinity);
    }
  });
});

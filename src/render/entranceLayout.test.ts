import { describe, expect, it } from 'vitest';
import { ENTRANCE } from '../data';
import { ROAD_CURB_WIDTH, carPaintGeometry, carTrimGeometry, curbRuns } from './entranceGeometry';
import {
  CAR,
  CAR_REACH,
  CAR_TOP,
  ENTRANCE_X,
  EDGE_BAND,
  ROAD,
  ROAD_KEPT_IN_VIEW,
  ROAD_TOP,
  STALL_DEPTH,
  STALL_WIDTH,
  STALLS_PER_ROW,
  YARDS,
  clearingDistance,
  carsFor,
  parkedCars,
  parkingStalls,
  type EntranceYard,
} from './entranceLayout';
import { forestLayout } from './forestLayout';
import { PROPS } from './props';
import { SCENERY_PROPS, hidesClearing, hidesRect, hidesZoo, sceneryLayout } from './sceneryLayout';
import { APRON_DEPTH, CURB_TOP, GRID_HALF, tileCenter } from './tiles';
import { CAMERA_AZIMUTH, MIN_ZOOM_SHARE } from './view';
import { ASPECT_MAX, ASPECT_MIN, VIEW_REACH, groundAt, viewHalfSize } from './viewReach';
import { MAX_VISITORS } from './wander';

describe.each<[string, EntranceYard]>(Object.entries(YARDS))('in the yard: %s', (_, yard) => {
  const PARKING = yard.parking;

  describe('the entrance road', () => {
    it('continues the cobbled approach from the apron edge straight out past every view', () => {
      // Ground's approach: the entrance tile and the apron tile below it, 1 wide, ending at the apron's bottom edge.
      const [gx, , gz] = tileCenter(ENTRANCE.x, ENTRANCE.y);
      expect(ROAD.minZ).toBeCloseTo(gz + 0.5 + APRON_DEPTH, 9);
      expect((ROAD.minX + ROAD.maxX) / 2).toBeCloseTo(gx, 9);
      expect(ROAD.maxX - ROAD.minX).toBeGreaterThanOrEqual(1);
      expect(ROAD.maxZ).toBeGreaterThan(VIEW_REACH);
      expect(ENTRANCE_X).toBe(gx);
    });

    it('hides nothing of the zoo: its surface past the apron edge, and its curbs', () => {
      // The road joins the apron flush at its edge, like the approach; a step past it the surface hides nothing.
      for (let z = ROAD.minZ + 0.05; z < GRID_HALF + 6; z += 0.1) {
        for (const x of [ROAD.minX, ENTRANCE_X, ROAD.maxX]) expect(hidesZoo(x, z, ROAD_TOP, 0), `${x}, ${z}`).toBe(false);
      }
      for (const [x0, x1, z0, z1] of curbRuns(yard)) {
        for (let t = 0; t <= 1; t += 0.05) {
          const x = x0 + (x1 - x0) * t;
          const z = z0 + (z1 - z0) * t;
          expect(hidesZoo(x, z, CURB_TOP, ROAD_CURB_WIDTH), `${x}, ${z}`).toBe(false);
        }
      }
    });
  });

  describe('the parking lot', () => {
    it('lies beside the road on the -x side, outside the grid, the apron row and the ground of the main building', () => {
      expect(PARKING.maxX).toBeCloseTo(ROAD.minX, 9);
      expect(PARKING.minZ).toBeGreaterThan(GRID_HALF + APRON_DEPTH);
      expect(PARKING.maxX).toBeLessThan(ENTRANCE_X);
      for (const r of yard.building) expect(r.minX >= PARKING.maxX || r.maxZ <= PARKING.minZ).toBe(true);
      // About 2 x 4 to 3 x 5 tiles.
      const [w, d] = [PARKING.maxX - PARKING.minX, PARKING.maxZ - PARKING.minZ];
      expect(Math.min(w, d)).toBeGreaterThanOrEqual(2);
      expect(Math.max(w, d)).toBeLessThanOrEqual(5);
      for (const [x, z] of [
        [PARKING.minX, PARKING.minZ],
        [PARKING.maxX, PARKING.minZ],
      ] as const) {
        expect(hidesZoo(x, z, ROAD_TOP, 0)).toBe(false);
      }
    });

    it('has stalls inside the lot, two rows facing the aisle', () => {
      const stalls = parkingStalls(yard);
      expect(stalls).toHaveLength(2 * STALLS_PER_ROW);
      for (const s of stalls) {
        expect(s.x - STALL_WIDTH / 2).toBeGreaterThanOrEqual(PARKING.minX - 1e-9);
        expect(s.x + STALL_WIDTH / 2).toBeLessThanOrEqual(PARKING.maxX + 1e-9);
        expect(s.z - STALL_DEPTH / 2).toBeGreaterThanOrEqual(PARKING.minZ - 1e-9);
        expect(s.z + STALL_DEPTH / 2).toBeLessThanOrEqual(PARKING.maxZ + 1e-9);
        // Facing the lot's middle line, where the aisle is.
        expect(Math.sign((PARKING.minZ + PARKING.maxZ) / 2 - s.z)).toBe(s.facing);
      }
    });
  });

  describe('parkedCars', () => {
    const stalls = parkingStalls(yard);
    const cars = parkedCars(stalls.length, yard);

    it('is the same on every call, and more visitors add cars without moving the ones already parked', () => {
      expect(parkedCars(stalls.length, yard)).toEqual(cars);
      expect(parkedCars(3, yard)).toEqual(cars.slice(0, 3));
      expect(parkedCars(0)).toEqual([]);
    });

    it('one car per two visitor figures, never more than the stalls', () => {
      expect(carsFor(0, 20)).toBe(0);
      expect(carsFor(1, 20)).toBe(1);
      expect(carsFor(MAX_VISITORS / 2, 20)).toBe(10);
      expect(carsFor(MAX_VISITORS, 20)).toBe(20);
    });

    it('fills every stall with a car of one of several colors when full', () => {
      expect(cars.length).toBe(stalls.length);
      expect(new Set(cars.map((c) => c.color)).size).toBeGreaterThan(2);
      for (const c of cars) {
        const stall = stalls.find((s) => Math.abs(s.x - c.x) < STALL_WIDTH / 2 && Math.abs(s.z - c.z) < 1e-9);
        expect(stall, `${c.x}, ${c.z}`).toBeDefined();
        // The car fits its stall.
        expect(Math.abs(c.x - stall!.x) + CAR.width / 2).toBeLessThan(STALL_WIDTH / 2);
        expect(CAR.length).toBeLessThan(STALL_DEPTH);
      }
      for (let i = 0; i < cars.length; i++) {
        for (let j = i + 1; j < cars.length; j++) {
          const [a, b] = [cars[i]!, cars[j]!];
          expect(Math.abs(a.x - b.x) >= CAR.width || Math.abs(a.z - b.z) >= CAR.length).toBe(true);
        }
      }
    });

    it('hides nothing of the zoo, each car as a column of its full height and reach', () => {
      for (const c of cars) expect(hidesZoo(c.x, c.z, CAR_TOP, CAR_REACH), `${c.x}, ${c.z}`).toBe(false);
      // Even a car in the stall nearest the apron would not.
      for (const s of parkingStalls(yard)) expect(hidesZoo(s.x, s.z, CAR_TOP, CAR_REACH), `${s.x}, ${s.z}`).toBe(false);
    });

    it('builds the cars no taller than CAR_TOP and no wider than CAR_REACH, standing on the concrete', () => {
      for (const g of [carPaintGeometry(), carTrimGeometry()]) {
        const pos = g.getAttribute('position');
        for (let i = 0; i < pos.count; i++) {
          expect(pos.getY(i)).toBeGreaterThanOrEqual(-1e-6);
          expect(pos.getY(i) + ROAD_TOP).toBeLessThanOrEqual(CAR_TOP + 1e-6);
          expect(Math.hypot(pos.getX(i), pos.getZ(i))).toBeLessThanOrEqual(CAR_REACH + 1e-6);
        }
      }
      // A few thousand triangles at most for all the cars: 2 boxes painted, 5 trim boxes per car.
      const triangles = (carPaintGeometry().index!.count + carTrimGeometry().index!.count) / 3;
      expect(triangles).toBe(84);
      expect(triangles * cars.length).toBeLessThan(3000);
    });
  });

  describe('the view onto the clearing', () => {
    it('keeps the road in view out to the bottom edge of the starting view (zoom fitZoom, pan at the grid center)', () => {
      const [x, z] = [ENTRANCE_X, ROAD_KEPT_IN_VIEW.maxZ];
      const h = viewHalfSize(ASPECT_MIN)[1] * MIN_ZOOM_SHARE;
      // The road point seen on the screen's bottom edge, straight below where the road crosses it.
      const across = x * Math.cos(CAMERA_AZIMUTH) - z * Math.sin(CAMERA_AZIMUTH);
      const [gx, gz] = groundAt(0, 0, across, -h);
      expect(gx).toBeCloseTo(x, 9);
      expect(gz).toBeCloseTo(z, 9);
      // The widest canvas shows less of it (its starting view is fitted to the height).
      expect(viewHalfSize(ASPECT_MAX)[1]).toBeLessThan(viewHalfSize(ASPECT_MIN)[1]);
      expect(ROAD_KEPT_IN_VIEW.minZ).toBe(ROAD.minZ);
    });

    it('lets no scenery model hide any part of the parking lot or the road near the entrance, at its real size', () => {
      let farSideTrees = 0;
      for (const [kind, pieces] of sceneryLayout([], yard)) {
        const sp = SCENERY_PROPS.find((s) => s.kind === kind)!;
        const def = PROPS[kind]!;
        for (const p of pieces) {
          const [x, , z] = p.pos;
          const [h, r] = [def.rawHeight * p.scale, sp.rawReach * p.scale];
          expect(hidesRect(x, z, h, r, PARKING), `${kind} at ${x}, ${z}`).toBe(false);
          expect(hidesClearing(x, z, h, r, yard), `${kind} at ${x}, ${z}`).toBe(false);
          // Trees on the road's far side (-x) next to the kept stretch stay. (Beside the parking lot the zoo's own rule
          // already turns most trees into bushes: they stand in front of the apron.)
          if (sp.tall && clearingDistance(x, z, yard) < EDGE_BAND && x < ROAD.minX && z > PARKING.maxZ + EDGE_BAND && z < ROAD_KEPT_IN_VIEW.maxZ) {
            farSideTrees++;
          }
        }
      }
      expect(farSideTrees).toBeGreaterThan(3);
    });

    it('regression guard: no canopy crown hides the parking lot or the road near the entrance (the hidesClearing predicate that builds the layout)', () => {
      for (const c of forestLayout([], yard)) expect(hidesClearing(c.x, c.z, c.top, c.radius, yard), `${c.x}, ${c.z}`).toBe(false);
    });

    it('measures hiding by the camera side: a tree in front of the lot hides it, one behind it does not', () => {
      const midZ = (PARKING.minZ + PARKING.maxZ) / 2;
      expect(hidesRect(PARKING.minX + 1, PARKING.maxZ + 1, 1.8, 0.4, PARKING)).toBe(true);
      expect(hidesRect(PARKING.minX - 0.5, midZ, 1.8, 0.4, PARKING)).toBe(false);
    });
  });

  describe('the clearing and the forest', () => {
    it('measures the distance to the road (running on past its end) and the parking lot', () => {
      expect(clearingDistance(ENTRANCE_X, ROAD.minZ + 5, yard)).toBe(0);
      expect(clearingDistance(ENTRANCE_X, ROAD.maxZ + 5, yard)).toBe(0);
      expect(clearingDistance((PARKING.minX + PARKING.maxX) / 2, (PARKING.minZ + PARKING.maxZ) / 2, yard)).toBe(0);
      expect(clearingDistance(ROAD.maxX + 2, ROAD.minZ + 10, yard)).toBeCloseTo(2, 9);
      expect(clearingDistance(PARKING.minX - 1, PARKING.minZ + 1, yard)).toBeCloseTo(1, 9);
    });

    it('leaves the road, the parking lot and its cars free of crowns and scenery models', () => {
      for (const c of forestLayout([], yard)) expect(clearingDistance(c.x, c.z, yard) - c.radius).toBeGreaterThan(0);
      for (const [kind, pieces] of sceneryLayout([], yard)) {
        const sp = SCENERY_PROPS.find((s) => s.kind === kind)!;
        for (const p of pieces) expect(clearingDistance(p.pos[0], p.pos[2], yard) - sp.rawReach * p.scale, kind).toBeGreaterThan(0);
      }
      // The cars stand inside the lot, so nothing that keeps off the lot touches them.
      for (const c of parkedCars(parkingStalls(yard).length, yard)) {
        expect(c.x - CAR.width / 2).toBeGreaterThan(PARKING.minX);
        expect(c.x + CAR.width / 2).toBeLessThan(PARKING.maxX);
        expect(c.z - CAR.length / 2).toBeGreaterThan(PARKING.minZ);
        expect(c.z + CAR.length / 2).toBeLessThan(PARKING.maxZ);
      }
    });
  });
});

it('a larger main building only takes ground from the forest: away from it the scenery stays as it was', () => {
  const spots = (yard: EntranceYard) => [...sceneryLayout([], yard).values()].flat().filter((p) => p.pos[2] < 0).map((p) => p.pos.join());
  expect(spots(YARDS.lawn)).toEqual(spots(YARDS.apron));
});

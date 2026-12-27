import { BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, PlaneGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CAR, YARDS, ROAD, ROAD_TOP, STALL_DEPTH, STALL_WIDTH, STALLS_PER_ROW, type EntranceYard } from './entranceLayout';
import { GROUND_Y } from './forestGeometry';
import { PALETTE } from './palette';
import { CURB_TOP } from './tiles';

/** A box spanning [minX, maxX] x [minY, maxY] x [minZ, maxZ]. */
function box(minX: number, maxX: number, minY: number, maxY: number, minZ: number, maxZ: number): BoxGeometry {
  return new BoxGeometry(maxX - minX, maxY - minY, maxZ - minZ).translate((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
}

function merged(parts: BufferGeometry[]): BufferGeometry {
  const geometry = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return geometry;
}

/** The concrete of the road and the parking lot: two flat slabs from the ground plane up to ROAD_TOP. Made once for every yard. */
export function concreteGeometry({ parking }: EntranceYard = YARDS.apron): BufferGeometry {
  return merged([
    box(ROAD.minX, ROAD.maxX, GROUND_Y, ROAD_TOP, ROAD.minZ, ROAD.maxZ),
    box(parking.minX, parking.maxX, GROUND_Y, ROAD_TOP, parking.minZ, parking.maxZ),
  ]);
}

/** Width of a road or parking lot curb; it rises from the concrete to CURB_TOP (tiles.ts). */
export const ROAD_CURB_WIDTH = 0.06;
/** The road's curbs start this far below the apron's bottom edge, so even they hide nothing of it (hidesZoo). */
export const CURB_START = ROAD.minZ + 0.15;

/** A curb, as the footprint rectangle of its top (minX, maxX, minZ, maxZ) on the concrete's edge. */
export type CurbRun = [number, number, number, number];

/**
 * The curbs: along both road edges from CURB_START to the road's end, the -x one open where the parking lot joins the
 * road, and along the parking lot's other three sides.
 */
export function curbRuns({ parking }: EntranceYard = YARDS.apron): CurbRun[] {
  const w = ROAD_CURB_WIDTH;
  return [
    [ROAD.maxX - w, ROAD.maxX, CURB_START, ROAD.maxZ],
    [ROAD.minX, ROAD.minX + w, CURB_START, parking.minZ + w],
    [ROAD.minX, ROAD.minX + w, parking.maxZ - w, ROAD.maxZ],
    [parking.minX, parking.minX + w, parking.minZ, parking.maxZ],
    [parking.minX, parking.maxX, parking.minZ, parking.minZ + w],
    [parking.minX, parking.maxX, parking.maxZ - w, parking.maxZ],
  ];
}

/** All curbs in one geometry, standing on the concrete. Made once for every yard. */
export function curbGeometry(yard: EntranceYard = YARDS.apron): BufferGeometry {
  return merged(curbRuns(yard).map(([x0, x1, z0, z1]) => box(x0, x1, ROAD_TOP - 0.01, CURB_TOP, z0, z1)));
}

/** The painted lines lie this little above the concrete, without z-fighting; this wide. */
const LINE_LIFT = 0.003;
const LINE_WIDTH = 0.04;
/** A stall line stops this short of the aisle. */
const LINE_SHORT = 0.1;

/** The stall lines: one between and beside every stall of both rows, from the lot's edge toward the aisle. Made once for every yard. */
export function stallLineGeometry({ parking }: EntranceYard = YARDS.apron): BufferGeometry {
  const lines: BufferGeometry[] = [];
  const length = STALL_DEPTH - LINE_SHORT;
  const rows = [parking.minZ + length / 2, parking.maxZ - length / 2];
  for (const z of rows) {
    for (let i = 0; i <= STALLS_PER_ROW; i++) {
      const x = parking.minX + i * STALL_WIDTH;
      lines.push(new PlaneGeometry(LINE_WIDTH, length).rotateX(-Math.PI / 2).translate(x, ROAD_TOP + LINE_LIFT, z));
    }
  }
  return merged(lines);
}

/** The cabin sits this far back from the car's middle (the car faces +z). */
const CABIN_BACK = 0.05;
const ROOF_THICKNESS = 0.03;

/**
 * The painted part of a car, facing +z with its wheels on y = 0: the body and the cabin's roof. The instance colors it
 * (CarPiece.color). 2 boxes, 24 triangles. Made once.
 */
export function carPaintGeometry(): BufferGeometry {
  const { length, width, clearance, bodyHeight, cabinLength, cabinWidth, cabinHeight } = CAR;
  const bodyTop = clearance + bodyHeight;
  const top = bodyTop + cabinHeight;
  return merged([
    box(-width / 2, width / 2, clearance, bodyTop, -length / 2, length / 2),
    box(-cabinWidth / 2, cabinWidth / 2, top - ROOF_THICKNESS, top, -CABIN_BACK - cabinLength / 2, -CABIN_BACK + cabinLength / 2),
  ]);
}

function colored(g: BufferGeometry, hex: string): BufferGeometry {
  const c = new Color(hex);
  const count = g.getAttribute('position').count;
  g.setAttribute('color', new Float32BufferAttribute(Array.from({ length: count }, () => [c.r, c.g, c.b]).flat(), 3));
  return g;
}

/**
 * The unpainted part of a car, in the same frame as carPaintGeometry: the cabin's windows under the roof and four
 * tyres, colored by vertex (PALETTE.carGlass, PALETTE.tyre). 5 boxes, 60 triangles. Made once.
 */
export function carTrimGeometry(): BufferGeometry {
  const { length, width, clearance, bodyHeight, cabinLength, cabinWidth, cabinHeight, wheelSize, wheelWidth } = CAR;
  const bodyTop = clearance + bodyHeight;
  const glassInset = 0.01;
  const parts = [
    colored(
      box(
        -cabinWidth / 2 + glassInset,
        cabinWidth / 2 - glassInset,
        bodyTop,
        bodyTop + cabinHeight - ROOF_THICKNESS,
        -CABIN_BACK - cabinLength / 2 + glassInset,
        -CABIN_BACK + cabinLength / 2 - glassInset,
      ),
      PALETTE.carGlass,
    ),
  ];
  // The tyres stick 0.01 out of the body's sides, their centers 0.15 in from each end.
  const wx = width / 2 - wheelWidth / 2 + 0.01;
  const wz = length / 2 - 0.15;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * wx;
      const z = sz * wz;
      parts.push(colored(box(x - wheelWidth / 2, x + wheelWidth / 2, 0, wheelSize, z - wheelSize / 2, z + wheelSize / 2), PALETTE.tyre));
    }
  }
  return merged(parts);
}

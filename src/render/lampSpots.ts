import { ENTRANCE } from '../data';
import type { PropPlacement } from './PropInstances';
import { tileCenter } from './tiles';

/** A light of a prop kind, in the model's own units like the parts of COMPOSITES (tools/models/import-props.ts). */
interface Light {
  x: number;
  z: number;
  /** Height of the glowing point; without one only the ground is lit. */
  y?: number;
  /** Radius of the lit ground in world units. */
  reach: number;
}

/** The kit's `lantern` file, standing at (x, z): its bulb is between 1.29 and 1.49 high. */
const lantern = (x: number, z: number): Light => ({ x, z, y: 1.4, reach: 1.25 });

/** The prop kinds that shine in the dark. */
export const LIGHTS: Readonly<Record<string, readonly Light[]>> = {
  lantern: [lantern(0, 0)],
  'drink-stand': [lantern(0.4, 0.38)],
  pizzeria: [lantern(0.95, 0.62)],
  bookshop: [lantern(-0.95, 0.62), lantern(0.05, 0.62)],
  campfire: [{ x: 0, z: 0, y: 0.3, reach: 1.5 }],
  'jack-o-lantern': [{ x: 0.15, z: 0.15, y: 0.4, reach: 1.1 }],
  'christmas-tree': [{ x: 0.3, z: 0.3, reach: 1.8 }],
  // In front of its door; the larger ones have lanterns, and light in the passage.
  'main-building': [{ x: -0.5, z: 0.75, reach: 1.3 }],
  'main-building-2': [lantern(-0.75, 1.35), lantern(0.75, 1.35)],
  'main-building-3': [lantern(-1.1, 1.45), lantern(1.1, 1.45), { x: 0, z: 0.4, reach: 1.4 }, { x: 3.5, z: 1.3, reach: 1.2 }],
  'main-building-4': [lantern(-1.1, 1.55), lantern(1.1, 1.55), { x: 0, z: 0.2, reach: 1.6 }, { x: 2.5, z: 1.3, reach: 1.2 }, { x: -3, z: 1.3, reach: 1.2 }],
};

/** A lit spot in world units: the ground under it, and the height of its glowing point if it has one. */
export interface LampSpot {
  x: number;
  z: number;
  y?: number;
  reach: number;
}

/** The entrance is lit too, under its gate. */
const GATE_SPOT: LampSpot = { x: tileCenter(ENTRANCE.x, ENTRANCE.y)[0], z: tileCenter(ENTRANCE.x, ENTRANCE.y)[2] + 0.5, reach: 1.5 };

/** The lit spots of the placed props (`groups`, by prop kind) and of the entrance. */
export function lampSpots(groups: ReadonlyMap<string, readonly PropPlacement[]>): LampSpot[] {
  const spots = [GATE_SPOT];
  for (const [kind, lights] of Object.entries(LIGHTS)) {
    for (const { pos, rotY, scale } of groups.get(kind) ?? []) {
      const [sin, cos] = [Math.sin(rotY), Math.cos(rotY)];
      for (const l of lights) {
        spots.push({
          x: pos[0] + (l.x * cos + l.z * sin) * scale,
          z: pos[2] + (l.z * cos - l.x * sin) * scale,
          ...(l.y !== undefined && { y: pos[1] + l.y * scale }),
          reach: l.reach,
        });
      }
    }
  }
  return spots;
}

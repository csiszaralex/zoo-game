import { getSpecies, type FeedType } from '../data';
import { footprint, habitatNeeds, meterStep, type HabitatObj } from '../game';
import { fenceHalfSize } from './fence';
import { habitatWater } from './habitatProps';
import type { PropPlacement } from './PropInstances';
import { extent, tilesCenter } from './tiles';
import { ANIMAL_FENCE_MARGIN } from './wander';

// The tray in every inhabited habitat with the food of its species, which goes down with the feed meter, and where the
// animals stand to eat from it (render only: the meter is the game's, src/game/meters.ts).

/** Radius and height of the wooden tray. */
export const TRAY_RADIUS = 0.24;
export const TRAY_HEIGHT = 0.05;

/** What lies on the tray: a loose heap in one colour, or pieces of these prop kinds in turn. */
export type FoodLook = { heap: 'hay' | 'grain' } | { props: readonly string[] };
export const FOOD_LOOKS: Readonly<Record<FeedType, FoodLook>> = {
  grass: { heap: 'hay' },
  grain: { heap: 'grain' },
  meat: { props: ['food-meat', 'food-ribs'] },
  fish: { props: ['food-fish'] },
  fruit: { props: ['food-apple', 'food-banana', 'food-orange'] },
};

/** The pieces of a full tray, one per step of the meter's scale (meterStep), in the order they disappear from the end: the top one goes first. */
const PIECES: readonly { x: number; z: number; y: number; turn: number }[] = [
  { x: 0.1, z: 0.08, y: 0, turn: 0.4 },
  { x: -0.1, z: 0.07, y: 0, turn: 2.2 },
  { x: 0.08, z: -0.1, y: 0, turn: 4 },
  { x: -0.09, z: -0.09, y: 0, turn: 5.3 },
  { x: 0, z: 0, y: 1, turn: 1.2 },
];

/**
 * Where the tray stands, local to the habitat's centre: at a side facing the camera, in front of the band of the props, and
 * at the other of the two such sides when the habitat's water lies along one.
 */
export function trayPlace(h: Pick<HabitatObj, 'id' | 'defId'>, halfW: number, halfD: number): { x: number; z: number } {
  const water = habitatWater(h.id, h.defId, halfW, halfD);
  const alongX = water ? water.rotY !== 0 : h.id % 2 === 0;
  const inset = ANIMAL_FENCE_MARGIN + TRAY_RADIUS;
  return alongX ? { x: 0, z: halfD - inset } : { x: halfW - inset, z: 0 };
}

/** How many of the tray's pieces are left at `at` (0 to 5): the feed meter's step on the care scale; null without animals. */
export function foodLeft(h: HabitatObj, at: number): number | null {
  return h.animals.length === 0 ? null : meterStep(1 - habitatNeeds(h, at).feed);
}

/** The angle the eating animals share around the tray, its open side being toward the middle of the habitat. */
const TABLE_ANGLE = 1.4 * Math.PI;
/** More animals than this stand in two rows. */
const ROW = 6;

/**
 * Where animal number `index` of `count` stands to eat from a tray at `tray`, and the heading it looks at it with: around
 * the tray, its head over it, inside its area (half-sizes `halfW`, `halfD`).
 */
export function eatingPlace(
  tray: { x: number; z: number },
  index: number,
  count: number,
  bodyLength: number,
  [halfW, halfD]: readonly [number, number],
): { x: number; z: number; look: number } {
  const angle = Math.atan2(-tray.x, -tray.z) + ((index + 0.5) / count - 0.5) * TABLE_ANGLE;
  const row = count > ROW ? index % 2 : 0;
  const dist = TRAY_RADIUS * 0.7 + bodyLength * (0.45 + 0.5 * row);
  const x = Math.min(halfW, Math.max(-halfW, tray.x + Math.sin(angle) * dist));
  const z = Math.min(halfD, Math.max(-halfD, tray.z + Math.cos(angle) * dist));
  return { x, z, look: Math.atan2(tray.x - x, tray.z - z) };
}

/** A heap of loose food; `share` of its full size. */
export interface Heap {
  pos: [number, number, number];
  heap: 'hay' | 'grain';
  share: number;
}

/** Height of a piece's lower layer: how much higher the top piece of a prop kind lies, in world units. */
const LAYER = 0.07;

/** The trays, heaps and food props of the habitats at the ground height `groundY`; `left` gives each habitat's foodLeft. */
export function foodPieces(
  habitats: readonly HabitatObj[],
  left: ReadonlyMap<number, number>,
  groundY: number,
  scaleOf: (kind: string) => number,
): { trays: [number, number, number][]; heaps: Heap[]; props: Map<string, PropPlacement[]> } {
  const trays: [number, number, number][] = [];
  const heaps: Heap[] = [];
  const props = new Map<string, PropPlacement[]>();
  for (const h of habitats) {
    const species = h.animals[0]?.speciesId;
    if (!species) continue;
    const tiles = footprint(h);
    const [cx, , cz] = tilesCenter(tiles);
    const tray = trayPlace(h, ...fenceHalfSize(...extent(tiles)));
    const [x, z] = [cx + tray.x, cz + tray.z];
    trays.push([x, groundY, z]);
    const steps = left.get(h.id) ?? 0;
    if (steps === 0) continue;
    const look = FOOD_LOOKS[getSpecies(species).feed];
    const top = groundY + TRAY_HEIGHT;
    if ('heap' in look) {
      heaps.push({ pos: [x, top, z], heap: look.heap, share: steps / PIECES.length });
      continue;
    }
    PIECES.slice(0, steps).forEach((p, i) => {
      const kind = look.props[i % look.props.length]!;
      const list = props.get(kind) ?? [];
      list.push({ pos: [x + p.x, top + p.y * LAYER, z + p.z], rotY: p.turn + h.id, scale: scaleOf(kind) });
      props.set(kind, list);
    });
  }
  return { trays, heaps, props };
}

import type { EquipmentKind } from '../data';
import { footprint } from '../game';
import type { HabitatObj } from '../game';
import { EQUIPMENT_PROPS, EQUIPMENT_RADIUS } from './equipment';
import { fenceHalfSize } from './fence';
import { PALETTE } from './palette';
import { PROPS, propDef } from './props';
import { between, seeded, type Rand } from './random';
import { extent, tilesCenter } from './tiles';
import { alongView } from './view';
import { ANIMAL_FENCE_MARGIN } from './wander';

/**
 * Prop kinds (keys of PROPS, src/render/props.ts) decorating each habitat type, by HabitatDef.id. The choice is
 * docs/art/environment-assets.md, "Kifutótípusok díszei": tall, narrow models, which grow tall at the largest scale
 * the band allows (PROP_MAX_RADIUS), rather than wide, flat ones, which stay pebbles. A `_sand` kind is a recoloured
 * copy of a Nature Kit file (PROP_VARIANTS, tools/models/import-props.ts).
 */
export const HABITAT_PROPS: Readonly<Record<string, readonly string[]>> = {
  meadow: ['flower_purpleA', 'flower_yellowA', 'plant_bush', 'stump_oldTall'],
  savanna: ['tree_plateau', 'crops_wheatStageB', 'grass', 'rock_tallF'],
  rocky: ['rock_tallC', 'rock_tallG', 'rock_tallI', 'plant_bushSmall'],
  forest: ['tree_pineTallA', 'tree_default_dark', 'stump_oldTall', 'mushroom_redGroup', 'mushroom_redTall'],
  swamp: ['lily_large', 'plant_flatTall', 'tree_thin_dark', 'crops_bambooStageB'],
  desert: ['cactus_tall', 'cactus_short', 'stone_tallG_sand', 'stone_tallF_sand'],
  jungle: ['tree_palmDetailedTall', 'plant_bushLargeTriangle', 'crops_bambooStageB', 'flower_redA'],
  arctic: ['stone_tallC', 'stone_tallI', 'stone_tallE'],
};

/** Water color by HabitatDef.id; its keys are the habitat types with a water strip (habitatWater). */
export const WATER_COLORS: Readonly<Record<string, string>> = {
  swamp: PALETTE.swampWater,
  arctic: PALETTE.arcticWater,
};
/** Habitat types with a water strip: the keys of WATER_COLORS. */
export const WATER_HABITATS: ReadonlySet<string> = new Set(Object.keys(WATER_COLORS));
/** Prop kinds that float on the water strip; the others stand on land. */
export const WATER_PROPS: ReadonlySet<string> = new Set(['lily_large']);

/**
 * A placed prop's scale is its PropDef.scale times a factor within this fraction of 1 either way, so its foot
 * radius is at most PropDef.rawRadius * PropDef.scale * (1 + PROP_SCALE_VARIATION).
 */
export const PROP_SCALE_VARIATION = 0.15;
/** Largest foot radius of a prop: half the band between the fence and the animals (habitatProps). */
export const PROP_MAX_RADIUS = ANIMAL_FENCE_MARGIN / 2;
/** Land props per world unit of fence the land props use (not the water side): 10 in a 2x2 habitat without water. */
const PROPS_PER_UNIT = 1.3;
/** Lilies per world unit of water strip length: 3 in a 2x2 habitat. */
const LILIES_PER_UNIT = 2;
/** Tries to find a spot clear of the props already placed before a prop is left out. */
const MAX_TRIES = 12;
/** Keeps a prop strictly inside its band despite float rounding. */
const EPS = 1e-6;

/** A prop in a habitat, local to the habitat center (x, z in world units). */
export interface PlacedProp {
  prop: string;
  x: number;
  z: number;
  rotY: number;
  /** Final uniform scale of the model. */
  scale: number;
  /** Radius of the prop's foot (world units); the canopy of a tree may reach beyond it. */
  radius: number;
}

/** The water strip of a habitat, local to its center: a `length` x `width` rectangle turned by rotY around y. */
export interface WaterStrip {
  x: number;
  z: number;
  length: number;
  width: number;
  rotY: number;
}

function seedOf(habitatId: number, defId: string): number {
  let h = Math.imul(habitatId, 0x9e3779b1);
  for (let i = 0; i < defId.length; i++) h = Math.imul(h ^ defId.charCodeAt(i), 0x01000193);
  return h;
}

/**
 * One side of the fence rectangle: the band along it lies between the fence (`perp` from the center) and
 * ANIMAL_FENCE_MARGIN inside it, and is `2 * along` long. `alongX` sides run along x (the -z and +z sides).
 */
interface Side {
  alongX: boolean;
  sign: 1 | -1;
  along: number;
  perp: number;
}

function sidesOf(halfW: number, halfD: number): Side[] {
  return [
    { alongX: true, sign: -1, along: halfW, perp: halfD },
    { alongX: true, sign: 1, along: halfW, perp: halfD },
    { alongX: false, sign: -1, along: halfD, perp: halfW },
    { alongX: false, sign: 1, along: halfD, perp: halfW },
  ];
}

/** Local point `t` along the side and `u` inside the fence. */
function pointOn(side: Side, t: number, u: number): [number, number] {
  const p = side.sign * (side.perp - u);
  return side.alongX ? [t, p] : [p, t];
}

/** Whether a side's outward normal points toward the camera (alongView), so its band is in plain view. */
function facesCamera(side: Side): boolean {
  const [nx, nz] = side.alongX ? [0, side.sign] : [side.sign, 0];
  return alongView(nx, nz) > 0;
}

/**
 * The side of the water strip: one of the sides facing the camera, so the water is not hidden behind the animals,
 * chosen by the habitat id (the first number of its seeded sequence).
 */
function waterSide(rand: Rand, sides: readonly Side[]): Side {
  const facing = sides.filter(facesCamera);
  return facing[Math.floor(rand() * facing.length)] ?? sides[0]!;
}

function stripOf(side: Side): WaterStrip {
  const length = 2 * (side.along - ANIMAL_FENCE_MARGIN);
  const [x, z] = pointOn(side, 0, ANIMAL_FENCE_MARGIN / 2);
  return { x, z, length, width: ANIMAL_FENCE_MARGIN, rotY: side.alongX ? 0 : Math.PI / 2 };
}

/**
 * The water strip of a WATER_HABITATS habitat (null for the others): the band along one side of the fence, between
 * the fence and the animals, without the corners, so land props still fit at both of its ends.
 */
export function habitatWater(habitatId: number, defId: string, halfW: number, halfD: number): WaterStrip | null {
  if (!WATER_HABITATS.has(defId)) return null;
  return stripOf(waterSide(seeded(seedOf(habitatId, defId)), sidesOf(halfW, halfD)));
}

/** Whether the feeding tray stands at the +z side of the habitat, or else at the +x side: the one without the water strip. */
export function trayOnZSide(h: Pick<HabitatObj, 'id' | 'defId'>, halfW: number, halfD: number): boolean {
  const water = habitatWater(h.id, h.defId, halfW, halfD);
  return water ? water.rotY !== 0 : h.id % 2 === 0;
}

/** Room between a piece of equipment and the fence, along x and z. */
const EQUIPMENT_GAP = 0.05;

/**
 * Where a piece of equipment stands, local to the habitat's centre. The climbing frame and the shelter are tall: they
 * stand in the corner farthest from the camera, so they hide neither the animals nor the tray. The pool is flat and would
 * be hidden there itself: it lies in the side corner away from the tray, beside the water strip if there is one.
 */
export function equipmentPlace(kind: EquipmentKind, h: Pick<HabitatObj, 'id' | 'defId'>, halfW: number, halfD: number): { x: number; z: number } {
  const inset = EQUIPMENT_RADIUS + EQUIPMENT_GAP;
  const [minX, minZ] = [inset - halfW, inset - halfD];
  if (kind !== 'pool') return { x: minX, z: minZ };
  const strip = WATER_HABITATS.has(h.defId) ? ANIMAL_FENCE_MARGIN : 0;
  return trayOnZSide(h, halfW, halfD) ? { x: halfW - inset - strip, z: minZ } : { x: minX, z: halfD - inset - strip };
}

/**
 * The props of a habitat of type `defId` whose fence has half-size halfW x halfD, local to the habitat center and
 * the same for the same arguments. Every prop's foot lies inside the fence and in the outer band no animal origin
 * enters (ANIMAL_FENCE_MARGIN wide, see animalArea), and no two feet overlap. Land props cycle through the type's
 * kinds in a shuffled order; in a habitat with water the lilies float on the strip and the land props keep off it.
 */
export function habitatProps(habitatId: number, defId: string, halfW: number, halfD: number): PlacedProp[] {
  const kinds = HABITAT_PROPS[defId] ?? [];
  const rand = seeded(seedOf(habitatId, defId));
  let sides = sidesOf(halfW, halfD);
  const placed: PlacedProp[] = [];
  const fits = (x: number, z: number, radius: number) => placed.every((p) => Math.hypot(p.x - x, p.z - z) >= p.radius + radius);
  const sized = (prop: string) => {
    const def = PROPS[prop];
    if (!def) return null;
    const scale = def.scale * (1 + between(-PROP_SCALE_VARIATION, PROP_SCALE_VARIATION, rand));
    const radius = def.rawRadius * scale;
    return radius <= PROP_MAX_RADIUS ? { scale, radius } : null;
  };
  /** Tries spots on `pick()`ed sides, `t` within `alongInset` of the side's ends. */
  const place = (prop: string, pick: () => Side, alongInset: number) => {
    const size = sized(prop);
    if (!size) return;
    const { scale, radius } = size;
    for (let i = 0; i < MAX_TRIES; i++) {
      const side = pick();
      const maxT = side.along - alongInset - radius - EPS;
      if (maxT < 0) continue;
      const t = between(-maxT, maxT, rand);
      const u = between(radius + EPS, ANIMAL_FENCE_MARGIN - radius - EPS, rand);
      const [x, z] = pointOn(side, t, u);
      if (!fits(x, z, radius)) continue;
      placed.push({ prop, x, z, rotY: rand() * 2 * Math.PI, scale, radius });
      return;
    }
  };

  if (WATER_HABITATS.has(defId)) {
    const water = waterSide(rand, sides);
    sides = sides.filter((s) => s !== water);
    const floating = kinds.filter((k) => WATER_PROPS.has(k));
    const count = Math.round(stripOf(water).length * LILIES_PER_UNIT);
    for (let i = 0; i < count && floating.length > 0; i++) place(floating[i % floating.length]!, () => water, ANIMAL_FENCE_MARGIN);
  }

  const land = kinds.filter((k) => !WATER_PROPS.has(k));
  // Fisher-Yates shuffle, so each habitat starts its cycle with a different kind.
  for (let i = land.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [land[i], land[j]] = [land[j]!, land[i]!];
  }
  const total = sides.reduce((n, s) => n + s.along, 0);
  const pickSide = () => {
    // A side's share of the props follows its length.
    let r = rand() * total;
    for (const s of sides) {
      r -= s.along;
      if (r < 0) return s;
    }
    return sides[sides.length - 1]!;
  };
  // `total` is half the length of the sides left for land props (each side runs 2 * along).
  const count = Math.round(2 * total * PROPS_PER_UNIT);
  for (let i = 0; i < count && land.length > 0; i++) place(land[i % land.length]!, pickSide, 0);
  return placed;
}

/** A placed prop in world coordinates and the habitat it belongs to. */
export interface PropPiece {
  habitatId: number;
  pos: [number, number, number];
  rotY: number;
  scale: number;
}

/** A water strip in world coordinates and the habitat it belongs to. */
export interface WaterPiece {
  habitatId: number;
  /** WATER_COLORS of the habitat's type. */
  color: string;
  pos: [number, number, number];
  rotY: number;
  length: number;
  width: number;
}

/**
 * World y of the water surface, where the floating props stand too: 0.01 above the habitat ground patch, which lies
 * at OVERLAY_LIFT (0.01, src/render/Ground.tsx), so the two do not z-fight.
 */
export const WATER_Y = 0.02;

/**
 * The props of every habitat in world coordinates, grouped by prop kind (one InstancedMesh each), and the water
 * strips. Props stand on the ground (y = `groundY`); floating props on the water (WATER_Y). A habitat's equipment is
 * among them, in its place (equipmentPlace), where the props in its way are left out.
 */
export function habitatPieces(
  habitats: readonly Pick<HabitatObj, 'id' | 'kind' | 'defId' | 'x' | 'y' | 'equipment'>[],
  groundY: number,
): { props: Map<string, PropPiece[]>; water: WaterPiece[] } {
  const props = new Map<string, PropPiece[]>();
  const water: WaterPiece[] = [];
  for (const h of habitats) {
    const tiles = footprint(h);
    const [cx, , cz] = tilesCenter(tiles);
    const [hw, hd] = fenceHalfSize(...extent(tiles));
    const add = (kind: string, x: number, y: number, z: number, rotY: number, scale: number) => {
      let list = props.get(kind);
      if (!list) props.set(kind, (list = []));
      list.push({ habitatId: h.id, pos: [cx + x, y, cz + z], rotY, scale });
    };
    const place = h.equipment && equipmentPlace(h.equipment.kind, h, hw, hd);
    for (const p of habitatProps(h.id, h.defId, hw, hd)) {
      if (place && Math.hypot(p.x - place.x, p.z - place.z) < EQUIPMENT_RADIUS + p.radius) continue;
      add(p.prop, p.x, WATER_PROPS.has(p.prop) ? WATER_Y : groundY, p.z, p.rotY, p.scale);
    }
    if (h.equipment && place) {
      const kind = EQUIPMENT_PROPS[h.equipment.kind];
      add(kind, place.x, groundY, place.z, 0, propDef(kind).scale);
    }
    const w = habitatWater(h.id, h.defId, hw, hd);
    const color = WATER_COLORS[h.defId];
    if (w && color) water.push({ habitatId: h.id, color, pos: [cx + w.x, WATER_Y, cz + w.z], rotY: w.rotY, length: w.length, width: w.width });
  }
  return { props, water };
}

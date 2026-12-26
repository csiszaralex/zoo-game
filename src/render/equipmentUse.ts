import type { EquipmentKind } from '../data';
import type { Stop } from './behaviour';
import { EQUIPMENT_RADIUS } from './equipment';
import { eatingPlace } from './foodPile';
import type { Rand } from './random';

// How an animal uses the equipment of its habitat (render only): it wades in the pool or drinks from it, climbs the
// frame, and rests under the shelter. One too large for that stands beside it.

/** The share of walks on which an animal goes to use the equipment, and for its species' favourite kind. */
export const USE_SHARE = 0.2;
export const FAVOURITE_USE_SHARE = 0.45;

/** Seconds a jump onto a deck of the climbing frame or down from it takes, and how high its arc is above the straight line. */
export const JUMP_S = 0.45;
const JUMP_ARC = 0.12;

/** An animal at most this long wades in the pool, or stands on a deck of the climbing frame. */
export const SMALL_LENGTH = 0.65;
/** A longer one, up to this length, puts its front feet on the low deck, if its species likes to climb. */
export const LEAN_LENGTH = 1;
/** The longest and the tallest animal that fits under the shelter. */
export const SHELTER_LENGTH = 1;
export const SHELTER_HEIGHT = 0.95;
/** Up to this length three animals fit side by side under the shelter, this far apart along x and z. */
const TINY_LENGTH = 0.4;
const ABREAST = 0.12;
/** Two animals use the equipment at least this many body lengths apart. */
const MATE_GAP = 0.3;

/** The decks of the climbing frame in world units from its middle: their middle, top, and where an animal jumps from. */
export const DECKS = [
  { at: 0.129, top: 0.212, from: { x: 0.45, z: 0.45 } },
  { at: -0.138, top: 0.408, from: { x: 0.5, z: -0.14 } },
] as const;

/** Radius of the pool's water, and how many animals drink around it. */
const POOL_RADIUS = 0.3;
const DRINKERS = 4;
/** Distance between the front and the hind feet, in body lengths. */
const FEET_APART = 0.5;

/** A place at the equipment to walk to. */
export interface Use extends Stop {
  /** The part of the equipment it takes: one animal at a time. */
  spot: string;
  act: 'wade' | 'drink' | 'climb' | 'rest' | 'watch';
  /** The deck to jump onto from there. */
  deck?: { x: number; z: number; top: number };
  /** How far its front is raised, with the feet on the low deck (radians). */
  lean?: number;
}

/** An animal at its present size. */
export interface Body {
  length: number;
  height: number;
  /** Whether its species likes to climb. */
  climbs: boolean;
}

/** `v` moved by the least that keeps it within `half` of 0. */
const within = (v: number, half: number) => Math.min(half, Math.max(-half, v));

/**
 * How an animal uses the piece at `place`, local to the habitat's centre; `area` is the half-size of the animals' own area
 * (animalArea) and `taken` the spots others use or walk to. Null when there is no free spot for it.
 */
export function equipmentUse(
  kind: EquipmentKind,
  place: { x: number; z: number },
  body: Body,
  area: readonly [number, number],
  taken: ReadonlySet<string>,
  rand: Rand = Math.random,
): Use | null {
  const { length } = body;
  /** One of the free uses that is not on top of a taken one: the places of a large animal nearly coincide. */
  const free = (uses: readonly Use[]): Use | null => {
    const others = uses.filter((u) => taken.has(u.spot));
    const left = uses.filter((u) => !taken.has(u.spot) && others.every((o) => Math.hypot(o.x - u.x, o.z - u.z) >= length * MATE_GAP));
    return left[Math.floor(rand() * left.length)] ?? null;
  };
  /** Around the piece on its open side, facing it. */
  const around = (act: Use['act'], radius: number): Use[] =>
    Array.from({ length: DRINKERS }, (_, i) => ({ ...eatingPlace(place, i, DRINKERS, length, area, radius), spot: `side${i}`, act }));
  if (kind === 'pool') {
    const wade: Use = { ...place, look: (rand() * 2 - 1) * Math.PI, spot: 'middle', act: 'wade' };
    return free([...(length <= SMALL_LENGTH ? [wade] : []), ...around('drink', POOL_RADIUS)]);
  }

  if (kind === 'shelter') {
    // It looks out of the open side, toward the middle of the habitat; the smallest rest three abreast.
    const look = Math.PI / 4;
    if (length <= SHELTER_LENGTH && body.height <= SHELTER_HEIGHT)
      return free((length <= TINY_LENGTH ? [0, -ABREAST, ABREAST] : [0]).map((side) => ({ x: place.x + side, z: place.z - side, look, spot: `under${side}`, act: 'rest' })));
    const beside = free(around('rest', EQUIPMENT_RADIUS));
    return beside && { ...beside, look: beside.look! + Math.PI };
  }

  if (length <= SMALL_LENGTH)
    return free(
      DECKS.map((d, i): Use => ({
        x: within(place.x + d.from.x, area[0]),
        z: within(place.z + d.from.z, area[1]),
        look: rand() * (Math.PI / 2),
        spot: `deck${i}`,
        act: 'climb',
        deck: { x: place.x + d.at, z: place.z + d.at, top: d.top },
      })),
    );
  if (body.climbs && length <= LEAN_LENGTH) {
    const [low] = DECKS;
    const feet = length * FEET_APART;
    const lean = Math.asin(Math.min(0.6, low.top / feet));
    // Its front feet stand on the middle of the low deck.
    const back = low.at + (feet / 2) * Math.cos(lean) * Math.SQRT1_2;
    return free([{ x: place.x + back, z: place.z + back, look: (-3 * Math.PI) / 4, spot: 'deck0', act: 'climb', lean }]);
  }
  return free(around('watch', EQUIPMENT_RADIUS));
}

/** How high an animal of this length stands when its front is raised by `lean`, so its hind feet stay on the ground. */
export const leanLift = (length: number, lean: number): number => ((length * FEET_APART) / 2) * Math.sin(lean);

/** A point of a jump from `a` to `b`, `share` (0 to 1) of the way. */
export function jumpPoint(a: Readonly<Record<'x' | 'y' | 'z', number>>, b: Readonly<Record<'x' | 'y' | 'z', number>>, share: number): { x: number; y: number; z: number } {
  const s = Math.min(1, Math.max(0, share));
  const mix = (k: 'x' | 'y' | 'z') => a[k] + (b[k] - a[k]) * s;
  return { x: mix('x'), y: mix('y') + JUMP_ARC * 4 * s * (1 - s), z: mix('z') };
}

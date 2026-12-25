import type { Personality } from '../game';
import type { Rand } from './random';
import { randomPointInArea } from './wander';

// How the personality of an animal and the company its species keeps show in its motion (render only, like wander.ts).

/** What a personality changes in the motion its species' temperament (temper.ts) gives. */
export interface Behaviour {
  /** Multiplies the time it stands still between two walks. */
  rest: number;
  /** Multiplies its walk speed. */
  speed: number;
  /** Multiplies how long it eats after being fed. */
  eat: number;
  /** The chance that it grazes by itself when it stops. */
  graze: number;
  /** Where it walks: anywhere, to the fence to look out, only around the middle, beside the others or away from them. */
  place: 'any' | 'fence' | 'middle' | 'beside' | 'apart';
  /** How many times it hops when cuddled, and how high compared to the usual hop. */
  hops: number;
  hopHeight: number;
}

const USUAL: Behaviour = { rest: 1, speed: 1, eat: 1, graze: 0.1, place: 'any', hops: 1, hopHeight: 1 };

export const BEHAVIOURS: Readonly<Record<Personality, Behaviour>> = {
  sleepy: { ...USUAL, rest: 2.5, speed: 0.75 },
  restless: { ...USUAL, rest: 0.3, speed: 1.2 },
  curious: { ...USUAL, place: 'fence' },
  friendly: { ...USUAL, place: 'beside' },
  loner: { ...USUAL, place: 'apart' },
  greedy: { ...USUAL, eat: 2, graze: 0.6 },
  shy: { ...USUAL, place: 'middle', hopHeight: 0.35 },
  cuddly: { ...USUAL, hops: 3, hopHeight: 1.2 },
};

/** Species that live in groups: they often walk beside the others. */
const HERD: ReadonlySet<string> = new Set([
  'zebra', 'alpaca', 'deer', 'goat', 'boar', 'wolf', 'capybara', 'meerkat', 'hyena', 'camel', 'bactrian_camel', 'reindeer', 'bison',
  'giraffe', 'lion', 'elephant', 'asian_elephant',
]);
/** Species whose adults live alone: they often keep away from the others. */
const SOLITARY: ReadonlySet<string> = new Set([
  'red_panda', 'okapi', 'leopard', 'snow_leopard', 'tiger', 'brown_bear', 'polar_bear', 'panda', 'indian_rhino',
]);

export type Company = 'herd' | 'solitary' | 'none';
export const companyOf = (speciesId: string): Company => (HERD.has(speciesId) ? 'herd' : SOLITARY.has(speciesId) ? 'solitary' : 'none');

/** The share of walks on which an animal follows its species' company, and the share on which it follows its own personality. */
const COMPANY_SHARE = 0.5;
const PERSONAL_SHARE = 0.85;
/** A shy animal stays within this share of its area, measured from the middle. */
const MIDDLE_SHARE = 0.4;
/** How many random points are compared to find one beside or away from the others. */
const TRIES = 8;
/** An animal beside another stands this many body lengths from it, so they do not walk into each other. */
const BESIDE_LENGTHS = 1;

/** A place to walk to, and the heading to look in there, if any. */
export interface Stop {
  x: number;
  z: number;
  look: number | null;
}

/** Where an animal walks next in its area (half-sizes `halfW`, `halfD`), given where the others of its habitat stand. */
export function nextStop(
  { place }: Behaviour,
  company: Company,
  [halfW, halfD]: readonly [number, number],
  bodyLength: number,
  others: readonly { x: number; z: number }[],
  rand: Rand = Math.random,
): Stop {
  const at = (scale = 1): Stop => {
    const [x, z] = randomPointInArea(halfW * scale, halfD * scale, rand);
    return { x, z, look: null };
  };
  const own = place !== 'any' && rand() < PERSONAL_SHARE;
  if (own && place === 'fence') return fenceStop(halfW, halfD, rand);
  if (own && place === 'middle') return at(MIDDLE_SHARE);
  const byCompany = company !== 'none' && rand() < COMPANY_SHARE;
  const wanted = own ? place : byCompany ? (company === 'herd' ? 'beside' : 'apart') : 'any';
  if (wanted === 'any' || others.length === 0) return at();

  const nearest = (p: Stop) => Math.min(...others.map((o) => Math.hypot(o.x - p.x, o.z - p.z)));
  // The lower the better: the distance missing from "right beside", or minus the distance for an animal that keeps away.
  const cost = (p: Stop) => (wanted === 'beside' ? Math.abs(nearest(p) - bodyLength * BESIDE_LENGTHS) : -nearest(p));
  let best = at();
  for (let i = 1; i < TRIES; i++) {
    const p = at();
    if (cost(p) < cost(best)) best = p;
  }
  return best;
}

/** A random point at one of the four sides, looking out over the fence. The models face +z, so heading 0 looks along +z. */
function fenceStop(halfW: number, halfD: number, rand: Rand): Stop {
  const [x, z] = randomPointInArea(halfW, halfD, rand);
  const side = Math.floor(rand() * 4);
  if (side === 0) return { x, z: halfD, look: 0 };
  if (side === 1) return { x: halfW, z, look: Math.PI / 2 };
  if (side === 2) return { x, z: -halfD, look: Math.PI };
  return { x: -halfW, z, look: -Math.PI / 2 };
}

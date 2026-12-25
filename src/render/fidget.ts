import type { Behaviour } from './behaviour';
import { between, type Rand } from './random';

// The small movements an animal makes besides its clips: the tail swishes, an ear twitches, the head looks around. Only
// angles here (radians); limbs.ts turns the bones.

/** The angles of an animal's small movements now. */
export interface FidgetPose {
  /** Tail to the side; the sign is the side. */
  tail: number;
  /** One twitch forward per ear. */
  ears: [number, number];
  /** Head turned to the side, and lowered (positive is down). */
  yaw: number;
  pitch: number;
}

export interface Fidget extends FidgetPose {
  /** Seconds until the next swish, twitch and look; a swish or a twitch under way counts on below 0. */
  swishIn: number;
  twitchIn: number;
  lookIn: number;
  twitchEar: 0 | 1;
  /** Where the head turns to. */
  yawTo: number;
}

/** One swish of the tail: how long, how far and how many times it goes there and back. */
export const SWISH_S = 1.6;
export const SWISH_ANGLE = 0.6;
const SWISHES = 2;
/** After a cuddle the tail wags this long, this far and this many times a second. */
export const WAG_S = 3;
const WAG_ANGLE = 0.6;
const WAG_HZ = 2.5;
const TWITCH_S = 0.3;
const TWITCH_ANGLE = 0.5;
/** The furthest the head turns to a side, and the chance that it looks straight ahead again. */
export const YAW_MAX = 0.6;
const AHEAD_CHANCE = 0.4;
/** How fast the head follows, per second. */
const HEAD_RATE = 3;

export function newFidget(rand: Rand = Math.random): Fidget {
  return { tail: 0, ears: [0, 0], yaw: 0, pitch: 0, swishIn: between(0, 5, rand), twitchIn: between(0, 7, rand), lookIn: between(0, 4, rand), twitchEar: 0, yawTo: 0 };
}

/** Moves the small movements on by `dt` seconds. `standing`: neither walking nor eating, only then does the head turn; `sinceCuddle` in seconds. */
export function stepFidget(f: Fidget, behaviour: Behaviour, dt: number, standing: boolean, sinceCuddle: number, rand: Rand = Math.random): void {
  f.swishIn -= dt;
  if (f.swishIn <= -SWISH_S) f.swishIn = between(2, 8, rand) / behaviour.swish;
  if (sinceCuddle >= 0 && sinceCuddle < WAG_S) f.tail = WAG_ANGLE * Math.sin(2 * Math.PI * WAG_HZ * sinceCuddle) * Math.min(1, 2 * (1 - sinceCuddle / WAG_S));
  else {
    const swish = f.swishIn < 0 ? -f.swishIn / SWISH_S : 0;
    f.tail = SWISH_ANGLE * Math.sin(2 * Math.PI * SWISHES * swish) * Math.sin(Math.PI * swish);
  }

  f.twitchIn -= dt;
  if (f.twitchIn <= -TWITCH_S) {
    f.twitchIn = between(2, 9, rand);
    f.twitchEar = rand() < 0.5 ? 0 : 1;
  }
  f.ears[0] = f.ears[1] = 0;
  if (f.twitchIn < 0) f.ears[f.twitchEar] = TWITCH_ANGLE * Math.sin((Math.PI * -f.twitchIn) / TWITCH_S);

  f.lookIn -= dt;
  if (f.lookIn <= 0) {
    f.lookIn = between(2, 5, rand) / behaviour.lookAround;
    f.yawTo = rand() < AHEAD_CHANCE ? 0 : between(-YAW_MAX, YAW_MAX, rand);
  }
  const follow = 1 - Math.exp(-HEAD_RATE * dt);
  f.yaw += ((standing ? f.yawTo : 0) - f.yaw) * follow;
  f.pitch += ((standing ? behaviour.droop : 0) - f.pitch) * follow;
}

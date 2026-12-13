import type { AnimalAnchors } from './CareEffects';
import type { Rand } from './random';
import { randomPointInArea } from './wander';

// Loose herds (render only, so Math.random is fine): a group species picks its next walk target near its fellows
// instead of anywhere in the habitat, so the herd drifts together without moving as one.

/** How far (world units) from the herd's centre a herd target may lie. */
export const HERD_RADIUS = 0.8;
/** Chance that a group animal ignores the herd and picks a free target, so it sometimes strays. */
export const HERD_FREE_CHANCE = 0.2;
/** Draws from the herd disc before giving up and picking a free target (the disc can lie mostly outside the area). */
const HERD_TRIES = 8;

/** Mean position of every animal in `anchors` except `selfId`, or null when there is no other animal. */
export function herdCentre(anchors: AnimalAnchors, selfId: number): [number, number] | null {
  let sumX = 0;
  let sumZ = 0;
  let n = 0;
  for (const [id, a] of anchors) {
    if (id === selfId) continue;
    sumX += a.x;
    sumZ += a.z;
    n++;
  }
  return n === 0 ? null : [sumX / n, sumZ / n];
}

/**
 * Next walk target of a group animal inside [-halfW, halfW] x [-halfD, halfD]: a free random point when there is no
 * centre or with chance HERD_FREE_CHANCE, otherwise a uniform point of the part of the disc of HERD_RADIUS
 * round the centre that lies inside the area.
 */
export function herdTarget(
  centre: [number, number] | null,
  halfW: number,
  halfD: number,
  rand: Rand = Math.random,
): [number, number] {
  if (!centre || rand() < HERD_FREE_CHANCE) return randomPointInArea(halfW, halfD, rand);
  const w = Math.max(0, halfW);
  const d = Math.max(0, halfD);
  // Redraw instead of clamping: clamping would put every miss on the fence line and pile the herd there.
  for (let i = 0; i < HERD_TRIES; i++) {
    const r = HERD_RADIUS * Math.sqrt(rand());
    const angle = rand() * 2 * Math.PI;
    const x = centre[0] + r * Math.cos(angle);
    const z = centre[1] + r * Math.sin(angle);
    if (Math.abs(x) <= w && Math.abs(z) <= d) return [x, z];
  }
  return randomPointInArea(halfW, halfD, rand);
}

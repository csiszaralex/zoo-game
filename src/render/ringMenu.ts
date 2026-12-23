/**
 * Where each care button of the ring menu sits, in rem from the ring's centre (x right, y down), in CARE_TYPES order:
 * the four corners around the bubble, wide enough apart that the bubble in the middle stays clear.
 */
export const RING_SLOTS: readonly (readonly [number, number])[] = [
  [-6.5, -3.75],
  [6.5, -3.75],
  [-6.5, 3.75],
  [6.5, 3.75],
];

/** How far the ring menu reaches from its centre, in rem: a slot plus half a button (w-40 wide, 5 rem high at most). */
const RING_REACH = { x: 6.5 + 5, y: 3.75 + 2.5 } as const;

/**
 * The part of the map the interface covers along each edge, in rem: the HUD on top, the build button on the left, and
 * a small margin elsewhere.
 */
const COVERED = { top: 4.5, right: 0.5, bottom: 0.5, left: 6.25 } as const;
/** What the first steps card covers on the left while it shows (FirstStepsCard: left-2 and w-60). */
const COVERED_LEFT_BY_CARD = 16;

const clamp = (v: number, min: number, max: number) => (min > max ? (min + max) / 2 : Math.min(max, Math.max(min, v)));

/** Half the height of a care bubble, and the farthest it moves down from under the HUD, in rem. */
const BUBBLE_HALF = 1.5;
const BUBBLE_SHIFT_MAX = 4;

/**
 * The centre of a care bubble in screen pixels: over its habitat (`x`, `y`), moved down when the HUD would cover it. One
 * that is farther up belongs to a habitat out of view and stays there, so such bubbles do not gather under the HUD.
 */
export function bubbleCentre([x, y]: readonly [number, number], remPx: number): [number, number] {
  const top = (COVERED.top + BUBBLE_HALF) * remPx;
  return [x, y < top && top - y <= BUBBLE_SHIFT_MAX * remPx ? top : y];
}

/**
 * The centre of the ring menu in screen pixels: over its habitat (`x`, `y`), pulled back so that all four buttons stay
 * on the free part of a `width` x `height` map. On a screen too small for the ring it is centred on the free part.
 */
export function ringCentre(
  [x, y]: readonly [number, number],
  { width, height }: { width: number; height: number },
  remPx: number,
  firstStepsCard: boolean,
): [number, number] {
  const left = (firstStepsCard ? COVERED_LEFT_BY_CARD : COVERED.left) + RING_REACH.x;
  return [
    clamp(x, left * remPx, width - (COVERED.right + RING_REACH.x) * remPx),
    clamp(y, (COVERED.top + RING_REACH.y) * remPx, height - (COVERED.bottom + RING_REACH.y) * remPx),
  ];
}

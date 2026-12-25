import { Vector3, type Camera } from 'three';
import { PATH_HEIGHT } from './tiles';
import type { Guest } from './visitorChat';

/** Height of a visitor's middle, and of the icon over its head, above the ground (the figures are 0.40 to 0.47 tall, VISITOR_PROPS). */
const BODY_Y = PATH_HEIGHT + 0.22;
export const THOUGHT_Y = PATH_HEIGHT + 0.72;
/** Half the width and height around the middle that takes a click, in world units, and at least this many pixels when zoomed out. */
const HALF_W = 0.17;
const HALF_H = 0.27;
const MIN_HALF_PX = 11;
/** Radius of the icon over a head, in pixels (VisitorBubbles draws it 2 rem wide). */
const THOUGHT_PX = 17;

const projected = new Vector3();

/**
 * The visitor whose figure or icon is under point (px, py) of a canvas of `width` x `height` pixels, or null; the nearest one
 * to the point when several are. Worked out on the screen, since the figures are instances that are never raycast. `zoom` is
 * the camera's pixels per world unit.
 */
export function guestAt(
  guests: readonly Guest[],
  [px, py]: readonly [number, number],
  camera: Camera,
  { width, height }: { width: number; height: number },
  zoom: number,
): Guest | null {
  const distTo = (g: Guest, y: number): [number, number] => {
    projected.set(g.x, y, g.z).project(camera);
    return [Math.abs(((projected.x + 1) * width) / 2 - px), Math.abs(((1 - projected.y) * height) / 2 - py)];
  };
  const halfW = Math.max(MIN_HALF_PX, HALF_W * zoom);
  const halfH = Math.max(MIN_HALF_PX, HALF_H * zoom);
  let best: Guest | null = null;
  let bestDist = Infinity;
  for (const g of guests) {
    const [dx, dy] = distTo(g, BODY_Y);
    let dist = dx <= halfW && dy <= halfH ? Math.hypot(dx, dy) : Infinity;
    if (g.thoughtS > 0) {
      const icon = Math.hypot(...distTo(g, THOUGHT_Y));
      if (icon <= THOUGHT_PX) dist = Math.min(dist, icon);
    }
    if (dist < bestDist) {
      best = g;
      bestDist = dist;
    }
  }
  return best;
}

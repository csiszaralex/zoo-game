import { AREA_IDS } from '../data';
import type { GroundRect } from './tiles';
import { CAMERA_ELEVATION, COS_A, MIN_ZOOM_SHARE, PAN_LIMIT, SIN_A, alongView, fitZoom, panBounds } from './view';

/**
 * The canvas aspect ratios (width / height) the forest must fill at every zoom and pan: 4:3 to 21:9. Portrait aspects
 * below 4:3 are NOT covered yet (the view there is taller than the forest assumes and reaches bare ground); that is
 * left to the tablet round.
 */
export const ASPECT_MIN = 4 / 3;
export const ASPECT_MAX = 21 / 9;

/**
 * Half the width and half the height (world units) of the view at the most zoomed-out zoom (MIN_ZOOM_SHARE of fitZoom)
 * on a canvas of `aspect`. drei's OrthographicCamera spans the canvas in pixels and divides it by the zoom, so the view
 * is the canvas size over the zoom; fitZoom grows linearly with the canvas, so any pixel size of that aspect will do.
 */
export function viewHalfSize(aspect: number): [number, number] {
  const height = 1000;
  const width = height * aspect;
  const zoom = fitZoom(width, height) * MIN_ZOOM_SHARE;
  return [width / 2 / zoom, height / 2 / zoom];
}

/** A ground point this far below the view's center line (along the screen's up axis) is 1 / sin(elevation) farther away. */
const SIN_E = Math.sin(CAMERA_ELEVATION);

/**
 * The ground point (x, z) seen at (sx, sy) world units right of and above the screen center, with the pan target at
 * (tx, tz). The screen's right axis lies on the ground along (cos A, -sin A); its up axis climbs away from the camera,
 * so a step `sy` up the screen reaches sy / sin(elevation) farther along the ground, toward -x and -z (CAMERA_AZIMUTH).
 */
export function groundAt(tx: number, tz: number, sx: number, sy: number): [number, number] {
  const far = sy / SIN_E;
  return [tx + sx * COS_A - far * SIN_A, tz - sx * SIN_A - far * COS_A];
}

/**
 * True when ground point (x, z), widened by `margin`, is seen in some view of a canvas of `aspect`: zoomed fully out
 * and with the pan target anywhere in `pan`. The seen ground is the Minkowski sum of that rectangle and the
 * view's footprint (a rectangle turned by the azimuth), a convex polygon whose sides lie along x, z and the footprint's
 * two axes; a point is inside it when its projection on each of the four lies within the sum's extent (separating axes).
 */
function seenAt(wx: number, wz: number, aspect: number, margin: number, pan: GroundRect): boolean {
  const [x, z] = [wx - (pan.minX + pan.maxX) / 2, wz - (pan.minZ + pan.maxZ) / 2];
  const [px, pz] = [(pan.maxX - pan.minX) / 2, (pan.maxZ - pan.minZ) / 2];
  const [a, h] = viewHalfSize(aspect);
  const b = h / SIN_E;
  const ax = Math.abs(COS_A);
  const az = Math.abs(SIN_A);
  const across = x * COS_A - z * SIN_A;
  const along = alongView(x, z);
  return (
    Math.abs(x) <= px + a * ax + b * az + margin &&
    Math.abs(z) <= pz + a * az + b * ax + margin &&
    Math.abs(across) <= a + px * ax + pz * az + margin &&
    Math.abs(along) <= b + px * az + pz * ax + margin
  );
}

/** The pan target's place in a zoo with every area. */
const WIDEST_PAN = panBounds(AREA_IDS);

/**
 * True when ground point (x, z), widened by `margin`, is seen in some view the camera allows on a canvas between
 * ASPECT_MIN and ASPECT_MAX, with the pan target anywhere in `pan` (panBounds; by default in a zoo with every area). fitZoom fits the grid's width on narrow canvases and its height on wide ones: below the
 * switch the view's width is fixed and its height shrinks as the aspect grows, above it the height is fixed and the
 * width grows. So every view between the two ends lies inside the view of one of them (viewReach.test.ts samples
 * the aspects in between).
 */
export function seenFromSomeView(x: number, z: number, margin = 0, pan: GroundRect = WIDEST_PAN): boolean {
  return seenAt(x, z, ASPECT_MIN, margin, pan) || seenAt(x, z, ASPECT_MAX, margin, pan);
}

/** The farthest any seen ground point lies from the grid center along x or z (the square fog's distance, fog.ts). */
export const VIEW_REACH = Math.max(
  ...[ASPECT_MIN, ASPECT_MAX].map((aspect) => {
    const [a, h] = viewHalfSize(aspect);
    const b = h / SIN_E;
    return PAN_LIMIT + Math.max(a * Math.abs(COS_A) + b * Math.abs(SIN_A), a * Math.abs(SIN_A) + b * Math.abs(COS_A));
  }),
);

/** The ground under the forest reaches this far past VIEW_REACH, so no view ends at its edge. */
export const FOREST_HALF = VIEW_REACH + 1;

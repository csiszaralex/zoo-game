import { GRID_SIZE } from '../data';

/**
 * Rotation of the isometric camera around the vertical axis (IsoCamera): it looks from +x and +z toward the grid
 * center, so the +x and +z sides of an object face the viewer.
 */
export const CAMERA_AZIMUTH = Math.PI / 4;

/** Downward tilt of the isometric camera (IsoCamera) from the horizontal. */
export const CAMERA_ELEVATION = (35 * Math.PI) / 180;

/** The pan target may move at most this far from the grid center along x and z (world units, IsoCamera). */
export const PAN_LIMIT = GRID_SIZE / 2;

interface XZ {
  x: number;
  z: number;
}

/**
 * Pulls the pan `target` back within PAN_LIMIT along x and z and moves the camera `position` by the same offset, so the
 * view angle stays. Mutates both (they are the controls' own vectors).
 */
export function clampPan(target: XZ, position: XZ): void {
  const x = Math.min(PAN_LIMIT, Math.max(-PAN_LIMIT, target.x));
  const z = Math.min(PAN_LIMIT, Math.max(-PAN_LIMIT, target.z));
  position.x += x - target.x;
  position.z += z - target.z;
  target.x = x;
  target.z = z;
}

/** The zoom range around the starting zoom (fitZoom): the view zooms out to MIN_ZOOM_SHARE of it and in to MAX_ZOOM_SHARE times it. */
export const MIN_ZOOM_SHARE = 0.6;
export const MAX_ZOOM_SHARE = 5;

/**
 * Zoom (pixels per world unit) that fits the whole grid on a canvas of `width` x `height` pixels. Seen from the iso
 * angle the grid is a diamond GRID_SIZE * sqrt(2) wide and that times sin(CAMERA_ELEVATION) tall; the extra units
 * leave a margin.
 */
export function fitZoom(width: number, height: number): number {
  const diag = GRID_SIZE * Math.SQRT2;
  return Math.min(width / (diag + 3), height / (diag * Math.sin(CAMERA_ELEVATION) + 4));
}

export interface ZoomRange {
  min: number;
  max: number;
}

/**
 * The zoom limits on a canvas of `width` x `height` pixels: MIN_ZOOM_SHARE and MAX_ZOOM_SHARE of its fitZoom. The forest
 * (viewReach.ts) assumes the zoom-out limit of the current canvas, so IsoCamera recomputes this when the canvas resizes.
 */
export function zoomRange(width: number, height: number): ZoomRange {
  const fit = fitZoom(width, height);
  return { min: fit * MIN_ZOOM_SHARE, max: fit * MAX_ZOOM_SHARE };
}

/** `zoom` limited to `range`: a zoom inside it is returned as is. */
export function clampZoom(zoom: number, range: ZoomRange): number {
  return Math.min(range.max, Math.max(range.min, zoom));
}

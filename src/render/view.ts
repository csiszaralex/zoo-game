import { AREA_DEPTH, GRID_SIZE, type AreaId } from '../data';
import { GRID_HALF, areaRect, type GroundRect } from './tiles';

/**
 * Rotation of the isometric camera around the vertical axis (IsoCamera): it looks from +x and +z toward the grid
 * center, so the +x and +z sides of an object face the viewer.
 */
export const CAMERA_AZIMUTH = Math.PI / 4;

/** Downward tilt of the isometric camera (IsoCamera) from the horizontal. */
export const CAMERA_ELEVATION = (35 * Math.PI) / 180;

/** Sine and cosine of CAMERA_AZIMUTH: (SIN_A, COS_A) is the ground direction from the view's target toward the camera. */
export const SIN_A = Math.sin(CAMERA_AZIMUTH);
export const COS_A = Math.cos(CAMERA_AZIMUTH);

/** Camera distance from its target; with an orthographic camera it only has to clear the scene. */
export const CAMERA_DISTANCE = 60;
/** Where the isometric camera starts (target at the origin), at CAMERA_AZIMUTH and CAMERA_ELEVATION. */
export const CAMERA_POSITION: [number, number, number] = [
  CAMERA_DISTANCE * Math.cos(CAMERA_ELEVATION) * Math.sin(CAMERA_AZIMUTH),
  CAMERA_DISTANCE * Math.sin(CAMERA_ELEVATION),
  CAMERA_DISTANCE * Math.cos(CAMERA_ELEVATION) * Math.cos(CAMERA_AZIMUTH),
];

/**
 * How far ground point (x, z) lies along the view, toward the camera (CAMERA_AZIMUTH): its projection on (SIN_A, COS_A).
 * Larger is nearer the camera and lower on the screen.
 */
export function alongView(x: number, z: number): number {
  return x * SIN_A + z * COS_A;
}

/**
 * How far along the ground, away from the camera (toward -x and -z), a point `height` above the ground hides it: the
 * camera looks down at CAMERA_ELEVATION, so the cover is height / tan(elevation).
 */
export function coverOf(height: number): number {
  return height / Math.tan(CAMERA_ELEVATION);
}

/**
 * The pan target may move at most this far from the grid center along x and z (world units, IsoCamera): the edge of a zoo
 * with every area (panBounds). The forest fills every view up to it (viewReach.ts), so buying an area never moves it.
 */
export const PAN_LIMIT = GRID_HALF + AREA_DEPTH;

/** Where the pan target may move in a zoo that owns `areas`: over its land. */
export function panBounds(areas: readonly AreaId[]): GroundRect {
  const rects = areas.map(areaRect);
  return {
    minX: Math.min(-GRID_HALF, ...rects.map((r) => r.minX)),
    maxX: Math.max(GRID_HALF, ...rects.map((r) => r.maxX)),
    minZ: Math.min(-GRID_HALF, ...rects.map((r) => r.minZ)),
    maxZ: Math.max(GRID_HALF, ...rects.map((r) => r.maxZ)),
  };
}

interface XZ {
  x: number;
  z: number;
}

/**
 * Pulls the pan `target` back within `bounds` (panBounds) and moves the camera `position` by the same offset, so the
 * view angle stays. Mutates both (they are the controls' own vectors).
 */
export function clampPan(target: XZ, position: XZ, bounds: GroundRect): void {
  const x = Math.min(bounds.maxX, Math.max(bounds.minX, target.x));
  const z = Math.min(bounds.maxZ, Math.max(bounds.minZ, target.z));
  position.x += x - target.x;
  position.z += z - target.z;
  target.x = x;
  target.z = z;
}

/** Screen pixels the view pans per arrow key press (IsoCamera); OrbitControls' default 7 crawled. */
export const KEY_PAN_PX = 40;

/**
 * Attribute that marks UI (the side panel's scrolling body, Panel) whose arrow keys belong to the browser: IsoCamera
 * does not pan for a key pressed while the focus is inside such an element, so the list scrolls instead.
 */
export const ARROW_KEYS_UI_ATTR = 'data-arrow-keys-ui';

/** Screen direction of each arrow key: x to the right, y up the screen. */
const ARROW_DIRECTION: Readonly<Record<string, readonly [number, number]>> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

/**
 * World offset (on the ground, y = 0) that moves the view `right` pixels to the right and `up` pixels up the screen at
 * `zoom` (pixels per world unit) for the isometric camera at CAMERA_AZIMUTH / CAMERA_ELEVATION. Screen right on the
 * ground is (cos A, 0, -sin A); screen up is -(sin A, 0, cos A), stretched by 1 / sin E because a ground step toward
 * the horizon covers only sin E of its length on screen. Adding it to the pan target and the camera shows what lay that
 * far right / up.
 */
export function screenPanOffset(right: number, up: number, zoom: number): XZ {
  const r = right / zoom;
  const u = up / zoom / Math.sin(CAMERA_ELEVATION);
  return {
    x: r * COS_A - u * SIN_A,
    z: -r * SIN_A - u * COS_A,
  };
}

/**
 * The pan of one press of the arrow key `key` (KeyboardEvent.key) at `zoom`: KEY_PAN_PX screen pixels in the arrow's
 * screen direction (screenPanOffset), or null for any other key.
 */
export function arrowPanOffset(key: string, zoom: number): XZ | null {
  const dir = ARROW_DIRECTION[key];
  return dir ? screenPanOffset(dir[0] * KEY_PAN_PX, dir[1] * KEY_PAN_PX, zoom) : null;
}

/** The zoom range around the starting zoom (fitZoom): the view zooms out to MIN_ZOOM_SHARE of it and in to MAX_ZOOM_SHARE times it. */
export const MIN_ZOOM_SHARE = 0.6;
export const MAX_ZOOM_SHARE = 5;
/** Photo mode goes in this much closer: a single animal can fill the picture. */
export const PHOTO_ZOOM = 2;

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
 * In photo mode (`photo`) the near limit is PHOTO_ZOOM times closer.
 */
export function zoomRange(width: number, height: number, photo = false): ZoomRange {
  const fit = fitZoom(width, height);
  return { min: fit * MIN_ZOOM_SHARE, max: fit * MAX_ZOOM_SHARE * (photo ? PHOTO_ZOOM : 1) };
}

/** `zoom` limited to `range`: a zoom inside it is returned as is. */
export function clampZoom(zoom: number, range: ZoomRange): number {
  return Math.min(range.max, Math.max(range.min, zoom));
}

/** Zoom multiplier of one mouse wheel notch (IsoCamera): the step OrbitControls took per wheel event at zoomSpeed 2. */
export const WHEEL_NOTCH_ZOOM = 0.95 ** 2;
/** Scroll amount of one mouse wheel notch: the deltaY a notched wheel usually reports in DOM_DELTA_PIXEL mode. */
export const WHEEL_NOTCH_PX = 100;
/** Pixels per line in DOM_DELTA_LINE mode: a notch of 3 lines (the usual system setting) zooms like WHEEL_NOTCH_PX. */
export const WHEEL_LINE_PX = WHEEL_NOTCH_PX / 3;
/** Pixels per page for a wheel event in DOM_DELTA_PAGE mode (the per-event clamp below limits it anyway). */
export const WHEEL_PAGE_PX = 800;
/** Strongest zoom change of a single wheel event: three notches, so one huge delta cannot jump across the range. */
export const WHEEL_MAX_STEP = WHEEL_NOTCH_ZOOM ** 3;

/** WheelEvent.deltaMode values (the DOM constants, kept here so the helper stays free of the DOM). */
const DOM_DELTA_LINE = 1;
const DOM_DELTA_PAGE = 2;

/**
 * The factor one wheel event multiplies the camera zoom by (IsoCamera). Proportional to the scroll amount, so a
 * touchpad's many small events zoom little each and a mouse notch (WHEEL_NOTCH_PX) zooms by WHEEL_NOTCH_ZOOM.
 * Scrolling down (`deltaY` > 0) zooms out. `ctrlKey` marks a touchpad pinch: browsers send it as a wheel event with
 * ctrlKey set and `deltaY` = -100 * ln(pinch scale), so exp(-deltaY / 100) follows the fingers 1:1 (a real
 * Ctrl + mouse wheel lands here too and takes the per-event limit). Every result lies within WHEEL_MAX_STEP and its
 * inverse.
 */
export function wheelZoomFactor(deltaY: number, deltaMode: number, ctrlKey = false): number {
  const unit = deltaMode === DOM_DELTA_LINE ? WHEEL_LINE_PX : deltaMode === DOM_DELTA_PAGE ? WHEEL_PAGE_PX : 1;
  const px = deltaY * unit;
  const factor = ctrlKey ? Math.exp(-px / 100) : WHEEL_NOTCH_ZOOM ** (px / WHEEL_NOTCH_PX);
  return Math.min(1 / WHEEL_MAX_STEP, Math.max(WHEEL_MAX_STEP, factor));
}

/**
 * The z-index range of a drei Html label on the map (FloatingGains, BinFillLabel): all of them at 0. drei's default puts
 * them at up to ~16.7 million by distance, above every panel and the level-up dialog; at 0 the interface, painted after
 * the canvas, stays on top.
 */
export const MAP_LABEL_Z_RANGE: [number, number] = [0, 0];

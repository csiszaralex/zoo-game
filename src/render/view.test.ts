import { OrthographicCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { AREA_IDS } from '../data';
import { GRID_HALF } from './tiles';
import {
  CAMERA_AZIMUTH,
  CAMERA_ELEVATION,
  COS_A,
  KEY_PAN_PX,
  MAX_ZOOM_SHARE,
  MIN_ZOOM_SHARE,
  PHOTO_ZOOM,
  PAN_LIMIT,
  SIN_A,
  WHEEL_MAX_STEP,
  WHEEL_NOTCH_ZOOM,
  alongView,
  arrowPanOffset,
  clampPan,
  clampZoom,
  coverOf,
  fitZoom,
  panBounds,
  screenPanOffset,
  wheelZoomFactor,
  zoomRange,
} from './view';

const vec = (x: number, y: number, z: number) => ({ x, y, z });

describe('panBounds', () => {
  it('is the plot, and reaches out over an area on its side only', () => {
    expect(panBounds([])).toEqual({ minX: -GRID_HALF, maxX: GRID_HALF, minZ: -GRID_HALF, maxZ: GRID_HALF });
    expect(panBounds(['brook'])).toEqual({ minX: -PAN_LIMIT, maxX: GRID_HALF, minZ: -GRID_HALF, maxZ: GRID_HALF });
    expect(panBounds([...AREA_IDS])).toEqual({ minX: -PAN_LIMIT, maxX: PAN_LIMIT, minZ: -PAN_LIMIT, maxZ: GRID_HALF });
  });
});

describe('clampPan', () => {
  const BOUNDS = panBounds([]);

  it('leaves a target inside the limit and the camera untouched', () => {
    const target = vec(1, 0, -2);
    const position = vec(30, 34, 30);
    clampPan(target, position, BOUNDS);
    expect(target).toEqual(vec(1, 0, -2));
    expect(position).toEqual(vec(30, 34, 30));
  });

  it('pulls a target past the limit back onto it and moves the camera by the same offset', () => {
    const target = vec(GRID_HALF + 2, 0, -GRID_HALF - 1);
    const position = vec(30, 34, 30);
    clampPan(target, position, BOUNDS);
    expect(target).toEqual(vec(GRID_HALF, 0, -GRID_HALF));
    expect(position).toEqual(vec(28, 34, 31));
  });
});

describe('zoomRange', () => {
  it('is MIN_ZOOM_SHARE to MAX_ZOOM_SHARE of the fit zoom of the canvas', () => {
    const fit = fitZoom(1707, 842);
    const range = zoomRange(1707, 842);
    expect(range.min).toBeCloseTo(fit * MIN_ZOOM_SHARE);
    expect(range.max).toBeCloseTo(fit * MAX_ZOOM_SHARE);
  });

  it('goes closer in photo mode, but not farther out', () => {
    const [usual, photo] = [zoomRange(1707, 842), zoomRange(1707, 842, true)];
    expect(photo.max).toBeCloseTo(usual.max * PHOTO_ZOOM);
    expect(photo.min).toBe(usual.min);
  });

  it('follows the canvas: a larger canvas gets a larger range', () => {
    const small = zoomRange(1000, 600);
    const large = zoomRange(1920, 1080);
    expect(large.min).toBeGreaterThan(small.min);
    expect(large.max).toBeGreaterThan(small.max);
  });
});

describe('clampZoom', () => {
  const range = { min: 10, max: 50 };

  it('keeps a zoom inside the range', () => {
    expect(clampZoom(25, range)).toBe(25);
    expect(clampZoom(10, range)).toBe(10);
    expect(clampZoom(50, range)).toBe(50);
  });

  it('pulls a zoom outside the range onto the nearest limit', () => {
    expect(clampZoom(4, range)).toBe(10);
    expect(clampZoom(80, range)).toBe(50);
  });

  it('pulls the zoom of a small window into the range of the enlarged one', () => {
    const grown = zoomRange(1920, 1080);
    const old = fitZoom(1280, 720) * MIN_ZOOM_SHARE;
    expect(old).toBeLessThan(grown.min);
    expect(clampZoom(old, grown)).toBe(grown.min);
  });
});

describe('wheelZoomFactor', () => {
  const PIXEL = 0;
  const LINE = 1;
  const PAGE = 2;

  it('zooms one mouse wheel notch (deltaY 100 px) by 0.95 ** 2, as the controls did at zoomSpeed 2', () => {
    expect(wheelZoomFactor(100, PIXEL)).toBeCloseTo(0.95 ** 2);
    expect(WHEEL_NOTCH_ZOOM).toBeCloseTo(0.9025);
  });

  it('scrolling down zooms out, scrolling up zooms in by the inverse, no scroll leaves the zoom', () => {
    expect(wheelZoomFactor(100, PIXEL)).toBeLessThan(1);
    expect(wheelZoomFactor(-100, PIXEL)).toBeGreaterThan(1);
    expect(wheelZoomFactor(-100, PIXEL) * wheelZoomFactor(100, PIXEL)).toBeCloseTo(1);
    expect(wheelZoomFactor(0, PIXEL)).toBe(1);
  });

  it('a small touchpad delta zooms only a little, and many of them add up to the same as one notch', () => {
    const small = wheelZoomFactor(4, PIXEL);
    expect(small).toBeLessThan(1);
    expect(small).toBeGreaterThan(0.995);
    expect(small ** 25).toBeCloseTo(wheelZoomFactor(100, PIXEL));
  });

  it('converts line and page deltas to pixels: a notch of 3 lines zooms like a 100 px notch', () => {
    expect(wheelZoomFactor(3, LINE)).toBeCloseTo(wheelZoomFactor(100, PIXEL));
    expect(wheelZoomFactor(-1, LINE)).toBeGreaterThan(1);
    expect(wheelZoomFactor(1, PAGE)).toBeLessThan(wheelZoomFactor(1, LINE));
  });

  it('limits a single event to WHEEL_MAX_STEP either way', () => {
    expect(wheelZoomFactor(10_000, PIXEL)).toBeCloseTo(WHEEL_MAX_STEP);
    expect(wheelZoomFactor(-10_000, PIXEL)).toBeCloseTo(1 / WHEEL_MAX_STEP);
    expect(wheelZoomFactor(5, PAGE)).toBeCloseTo(WHEEL_MAX_STEP);
  });

  it('follows a touchpad pinch (ctrlKey, deltaY = -100 * ln scale) 1:1', () => {
    expect(wheelZoomFactor(-100 * Math.log(1.2), PIXEL, true)).toBeCloseTo(1.2);
    expect(wheelZoomFactor(-100 * Math.log(0.9), PIXEL, true)).toBeCloseTo(0.9);
  });
});

describe('arrowPanOffset', () => {
  const WIDTH = 1200;
  const HEIGHT = 800;

  /**
   * Pixel offset from the screen centre at which a ground point `offset` away from the pan target shows, seen by a
   * three OrthographicCamera set up like IsoCamera's (drei sizes left/right/top/bottom to the canvas in pixels). Moving
   * the target and the camera by `offset` brings that point to the centre, so this is how far the view moved.
   */
  function screenShift(offset: { x: number; z: number }, zoom: number) {
    const camera = new OrthographicCamera(-WIDTH / 2, WIDTH / 2, HEIGHT / 2, -HEIGHT / 2, 0.1, 200);
    camera.zoom = zoom;
    camera.position.set(
      60 * Math.cos(CAMERA_ELEVATION) * Math.sin(CAMERA_AZIMUTH),
      60 * Math.sin(CAMERA_ELEVATION),
      60 * Math.cos(CAMERA_ELEVATION) * Math.cos(CAMERA_AZIMUTH),
    );
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const ndc = new Vector3(offset.x, 0, offset.z).project(camera);
    return { right: (ndc.x * WIDTH) / 2, up: (ndc.y * HEIGHT) / 2 };
  }

  it.each([
    ['ArrowRight', KEY_PAN_PX, 0],
    ['ArrowLeft', -KEY_PAN_PX, 0],
    ['ArrowUp', 0, KEY_PAN_PX],
    ['ArrowDown', 0, -KEY_PAN_PX],
  ])('%s moves the view KEY_PAN_PX screen pixels in its direction', (key, right, up) => {
    const offset = arrowPanOffset(key, 30);
    expect(offset).not.toBeNull();
    const shift = screenShift(offset!, 30);
    expect(shift.right).toBeCloseTo(right, 6);
    expect(shift.up).toBeCloseTo(up, 6);
  });

  it('moves the same screen distance at any zoom, so its world size scales with 1 / zoom', () => {
    const near = arrowPanOffset('ArrowUp', 60)!;
    const far = arrowPanOffset('ArrowUp', 15)!;
    expect(far.x).toBeCloseTo(near.x * 4, 9);
    expect(far.z).toBeCloseTo(near.z * 4, 9);
    expect(screenShift(far, 15).up).toBeCloseTo(KEY_PAN_PX, 6);
  });

  it('points the way the old OrbitControls key pan did', () => {
    // OrbitControls panned an ortho camera along its matrix column 0 (screen right) and, with screenSpacePanning off,
    // along up x right (into the screen on the ground) for the up arrow.
    const right = arrowPanOffset('ArrowRight', 1)!;
    expect(right.x).toBeCloseTo(KEY_PAN_PX * Math.cos(CAMERA_AZIMUTH), 9);
    expect(right.z).toBeCloseTo(-KEY_PAN_PX * Math.sin(CAMERA_AZIMUTH), 9);
    const up = arrowPanOffset('ArrowUp', 1)!;
    expect(Math.atan2(-up.x, -up.z)).toBeCloseTo(CAMERA_AZIMUTH, 9);
  });

  it('gives null for any other key', () => {
    expect(arrowPanOffset('a', 30)).toBeNull();
    expect(arrowPanOffset('Enter', 30)).toBeNull();
  });

  it('is the screenPanOffset of KEY_PAN_PX in the arrow direction', () => {
    expect(arrowPanOffset('ArrowLeft', 20)).toEqual(screenPanOffset(-KEY_PAN_PX, 0, 20));
  });
});

describe('alongView and coverOf', () => {
  // An orthographic camera at the iso angle (as IsoCamera places it), looking at the grid center.
  const camera = new OrthographicCamera(-10, 10, 10, -10, 0.1, 200);
  camera.position.set(
    60 * Math.cos(CAMERA_ELEVATION) * Math.sin(CAMERA_AZIMUTH),
    60 * Math.sin(CAMERA_ELEVATION),
    60 * Math.cos(CAMERA_ELEVATION) * Math.cos(CAMERA_AZIMUTH),
  );
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const screen = (x: number, y: number, z: number) => new Vector3(x, y, z).project(camera);

  it('alongView grows toward the camera: a ground point farther along it is lower on the screen', () => {
    expect(alongView(1, 1)).toBeGreaterThan(alongView(0, 0));
    expect(screen(1, 0, 1).y).toBeLessThan(screen(0, 0, 0).y);
    // Points with the same alongView lie on one screen row.
    expect(screen(2, 0, -2).y).toBeCloseTo(screen(0, 0, 0).y, 9);
  });

  it('coverOf(height): a point that high above the ground hides the ground point that far away from the camera', () => {
    const [x, z, h] = [1.5, -0.5, 1.2];
    const top = screen(x, h, z);
    const hidden = screen(x - coverOf(h) * SIN_A, 0, z - coverOf(h) * COS_A);
    expect(hidden.x).toBeCloseTo(top.x, 9);
    expect(hidden.y).toBeCloseTo(top.y, 9);
  });
});

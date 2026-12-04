import { describe, expect, it } from 'vitest';
import {
  MAX_ZOOM_SHARE,
  MIN_ZOOM_SHARE,
  PAN_LIMIT,
  WHEEL_MAX_STEP,
  WHEEL_NOTCH_ZOOM,
  clampPan,
  clampZoom,
  fitZoom,
  wheelZoomFactor,
  zoomRange,
} from './view';

const vec = (x: number, y: number, z: number) => ({ x, y, z });

describe('clampPan', () => {
  it('leaves a target inside the limit and the camera untouched', () => {
    const target = vec(1, 0, -2);
    const position = vec(30, 34, 30);
    clampPan(target, position);
    expect(target).toEqual(vec(1, 0, -2));
    expect(position).toEqual(vec(30, 34, 30));
  });

  it('pulls a target past the limit back onto it and moves the camera by the same offset', () => {
    const target = vec(PAN_LIMIT + 2, 0, -PAN_LIMIT - 1);
    const position = vec(30, 34, 30);
    clampPan(target, position);
    expect(target).toEqual(vec(PAN_LIMIT, 0, -PAN_LIMIT));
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

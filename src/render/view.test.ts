import { describe, expect, it } from 'vitest';
import { MAX_ZOOM_SHARE, MIN_ZOOM_SHARE, PAN_LIMIT, clampPan, clampZoom, fitZoom, zoomRange } from './view';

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

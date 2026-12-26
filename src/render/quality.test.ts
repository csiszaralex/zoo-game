import { expect, it } from 'vitest';
import { SLOW_WINDOWS, WARM_UP_S, WINDOW_S, lowerLevel, newFrameWatch, parseQualitySettings, watchFrame } from './quality';

/** The seconds after which `fps` frames per second count as slow, or null within a minute. */
const slowAfter = (fps: number, watch = newFrameWatch()): number | null => {
  for (let i = 1; i <= 60 * fps; i++) if (watchFrame(watch, 1 / fps)) return i / fps;
  return null;
};

it('only lasting slowness counts, and a browser held at 30 frames a second is not slow', () => {
  const after = slowAfter(20)!;
  expect(after).toBeGreaterThanOrEqual(WARM_UP_S + SLOW_WINDOWS * WINDOW_S);
  expect(after).toBeLessThan(WARM_UP_S + SLOW_WINDOWS * WINDOW_S + 1);
  expect(slowAfter(30)).toBeNull();
  expect(slowAfter(60)).toBeNull();
});

it('a smooth while in between and a pause start the counting over', () => {
  const watch = newFrameWatch();
  const run = (fps: number, seconds: number) => Array.from({ length: fps * seconds }, () => watchFrame(watch, 1 / fps)).some(Boolean);
  expect(run(20, WARM_UP_S + 2 * WINDOW_S)).toBe(false);
  expect(run(60, 2 * WINDOW_S)).toBe(false);
  expect(run(20, 2 * WINDOW_S)).toBe(false);
  expect(watchFrame(watch, 300)).toBe(false);
  expect(run(20, WARM_UP_S)).toBe(false);
});

it('goes down one level at a time and stays at the lowest', () => {
  expect(lowerLevel('high')).toBe('medium');
  expect(lowerLevel('medium')).toBe('low');
  expect(lowerLevel('low')).toBe('low');
});

it('reads the stored choice, and leaves it to the game when there is none or it is wrong', () => {
  expect([null, 3, {}, { choice: 'ultra' }, { choice: 'low' }].map((raw) => parseQualitySettings(raw).choice)).toEqual(['auto', 'auto', 'auto', 'auto', 'low']);
});

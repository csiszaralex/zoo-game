import { create } from 'zustand';
import { browserSetting } from '../store/browserSetting';
import { usePhotoMode } from './photo';

/** How finely the park is drawn, from the finest: each level leaves out what the measurements in docs/perf found worth it. */
export const QUALITY_LEVELS = ['high', 'medium', 'low'] as const;
export type QualityLevel = (typeof QUALITY_LEVELS)[number];
/** What the player chooses from: a level, or the finest that this device draws smoothly. */
export const QUALITY_CHOICES = ['auto', ...QUALITY_LEVELS] as const;
export type QualityChoice = (typeof QUALITY_CHOICES)[number];

export interface Quality {
  /** The most canvas pixels per CSS pixel along a side; below 1 the picture is stretched. */
  maxDpr: number;
  /** Whether the animals cast a shadow. */
  animalShadows: boolean;
  /** The shadows are redrawn in every this many-th frame. */
  shadowEvery: number;
}

export const QUALITIES: Readonly<Record<QualityLevel, Quality>> = {
  high: { maxDpr: 2, animalShadows: true, shadowEvery: 2 },
  medium: { maxDpr: 1, animalShadows: false, shadowEvery: 2 },
  low: { maxDpr: 0.75, animalShadows: false, shadowEvery: 4 },
};

export interface QualitySettings {
  choice: QualityChoice;
}

export function parseQualitySettings(raw: unknown): QualitySettings {
  const choice = typeof raw === 'object' && raw !== null && 'choice' in raw ? raw.choice : null;
  return { choice: QUALITY_CHOICES.find((c) => c === choice) ?? 'auto' };
}

/** The choice belongs to the device, so a laptop and a tablet can differ. */
export const { use: useQualitySettings, set: setQualityChoice } = browserSetting('zoo-quality', parseQualitySettings);

/** The level 'auto' stands at. It only goes down, and starts over when the page opens again, so the picture does not flicker between two levels. */
export const useAutoLevel = create<{ level: QualityLevel }>()(() => ({ level: 'high' }));

/** The level the park is drawn at now: always the finest in photo mode. */
export function useQualityLevel(): QualityLevel {
  const { choice } = useQualitySettings();
  const { level } = useAutoLevel();
  const photo = usePhotoMode((s) => s.on);
  return photo ? 'high' : choice === 'auto' ? level : choice;
}

/** The next level down, or the lowest itself. */
export const lowerLevel = (level: QualityLevel): QualityLevel => QUALITY_LEVELS[Math.min(QUALITY_LEVELS.indexOf(level) + 1, QUALITY_LEVELS.length - 1)]!;

/**
 * Below this many frames per second for SLOW_WINDOWS windows of WINDOW_S seconds in a row the park is too slow. It is under
 * 30, the rate to which a browser saving power holds every page: no lower level would help there.
 */
export const SLOW_FPS = 28;
export const WINDOW_S = 4;
export const SLOW_WINDOWS = 3;
/** The first seconds, while models still load, do not count. */
export const WARM_UP_S = 10;
/** A frame longer than this is a pause (a hidden tab, a sleeping laptop) and not slow drawing. */
const PAUSE_S = 1;

/** The frames counted so far to tell whether drawing is slow for long. */
export interface FrameWatch {
  warmUp: number;
  seconds: number;
  frames: number;
  slow: number;
}
export const newFrameWatch = (): FrameWatch => ({ warmUp: WARM_UP_S, seconds: 0, frames: 0, slow: 0 });

/** Counts a frame that took `dt` seconds; true when the park has been slow for long, and the counting starts over. */
export function watchFrame(w: FrameWatch, dt: number): boolean {
  if (dt > PAUSE_S) {
    Object.assign(w, newFrameWatch());
    return false;
  }
  if (w.warmUp > 0) {
    w.warmUp -= dt;
    return false;
  }
  w.seconds += dt;
  w.frames++;
  if (w.seconds < WINDOW_S) return false;
  w.slow = w.frames / w.seconds < SLOW_FPS ? w.slow + 1 : 0;
  w.seconds = 0;
  w.frames = 0;
  if (w.slow < SLOW_WINDOWS) return false;
  Object.assign(w, newFrameWatch());
  return true;
}

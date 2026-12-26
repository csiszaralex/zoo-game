import { browserSetting } from '../store/browserSetting';

/** The player's sound settings, kept by the browser (browserSetting). */
export interface SoundSettings {
  /** 0 to 1, as the sliders stand; gainOf turns it into loudness. */
  ambience: number;
  effects: number;
  muted: boolean;
}

export const SOUND_KEY = 'zoo-sound';
export const DEFAULT_SOUND: SoundSettings = { ambience: 0.5, effects: 0.6, muted: false };

const volumeOf = (v: unknown, fallback: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : fallback);

/** The settings in a stored value; whatever is missing or wrong in it falls back to the default. */
export function parseSound(raw: unknown): SoundSettings {
  const s = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<Record<keyof SoundSettings, unknown>>;
  return {
    ambience: volumeOf(s.ambience, DEFAULT_SOUND.ambience),
    effects: volumeOf(s.effects, DEFAULT_SOUND.effects),
    muted: s.muted === true,
  };
}

/** The gain of a slider value: squared, so the steps sound even. */
export const gainOf = (volume: number): number => volume * volume;

export const { use: useSoundSettings, set: setSound } = browserSetting(SOUND_KEY, parseSound);

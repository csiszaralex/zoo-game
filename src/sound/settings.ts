import { create } from 'zustand';

/** The player's sound settings. They belong to the browser, not to the save: importing a game does not change them. */
export interface SoundSettings {
  /** 0 to 1, as the sliders stand; gainOf turns it into loudness. */
  ambience: number;
  effects: number;
  muted: boolean;
}

export const SOUND_KEY = 'zoo-sound';
export const DEFAULT_SOUND: SoundSettings = { ambience: 0.5, effects: 0.6, muted: false };

const volumeOf = (v: unknown, fallback: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : fallback);

/** The settings stored as `text`; whatever is missing or wrong in it falls back to the default. */
export function parseSound(text: string | null): SoundSettings {
  let raw: unknown = null;
  try {
    raw = JSON.parse(text ?? 'null');
  } catch {
    // Not ours: the defaults.
  }
  const s = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<Record<keyof SoundSettings, unknown>>;
  return {
    ambience: volumeOf(s.ambience, DEFAULT_SOUND.ambience),
    effects: volumeOf(s.effects, DEFAULT_SOUND.effects),
    muted: s.muted === true,
  };
}

/** The gain of a slider value: squared, so the steps sound even. */
export const gainOf = (volume: number): number => volume * volume;

// A browser may refuse localStorage altogether; the settings then last until the page closes.
function load(): string | null {
  try {
    return globalThis.localStorage?.getItem(SOUND_KEY) ?? null;
  } catch {
    return null;
  }
}

export const useSoundSettings = create<SoundSettings>()(() => parseSound(load()));

export function setSound(change: Partial<SoundSettings>): void {
  useSoundSettings.setState(change);
  try {
    globalThis.localStorage?.setItem(SOUND_KEY, JSON.stringify(useSoundSettings.getState()));
  } catch {
    // See load.
  }
}

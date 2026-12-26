import { create } from 'zustand';

/**
 * A player's setting that belongs to the browser, not to the save: importing a game does not change it. It is kept as
 * JSON in localStorage under `key`; `parse` reads the stored value (null without one, or when it is not JSON) and
 * gives the default for whatever is missing or wrong in it.
 */
export function browserSetting<T extends object>(key: string, parse: (raw: unknown) => T) {
  // A browser may refuse localStorage altogether; the setting then lasts until the page closes.
  const load = (): unknown => {
    try {
      return JSON.parse(globalThis.localStorage?.getItem(key) ?? 'null');
    } catch {
      return null;
    }
  };
  const use = create<T>()(() => parse(load()));
  const set = (change: Partial<T>): void => {
    use.setState(change);
    try {
      globalThis.localStorage?.setItem(key, JSON.stringify(use.getState()));
    } catch {
      // See load.
    }
  };
  return { use, set };
}

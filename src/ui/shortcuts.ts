import type { BuildTool } from './mode';

/** The letter of each build tool, shown on its buttons (the build mode button and the tool picker). */
export const TOOL_KEYS: Readonly<Record<BuildTool, string>> = { build: 'E', demolish: 'B', move: 'A' };
/** Opens or closes the stock panel. */
export const STOCK_KEY = 'K';
/** Opens or closes the animal book. */
export const ALBUM_KEY = 'F';
/** Opens or closes the safari. */
export const SAFARI_KEY = 'S';
/** Mutes the game, or lets it sound again. */
export const MUTE_KEY = 'M';
/** Opens or closes the help. */
export const HELP_KEY = 'H';
/** Turns the shop or decoration being placed or moved by 90 degrees. */
export const TURN_KEY = 'R';
/** Starts photo mode. */
export const PHOTO_KEY = 'P';

/**
 * A keyboard shortcut of the interface: a build tool, the stock panel, the animal book, the safari, the help, muting, turning, photo mode, or a build menu tab by its index (keys 1 to 9).
 * The camera's keys (zoom, centre) are in src/render/keys.ts.
 */
export type AppShortcut = { type: 'tool'; tool: BuildTool } | { type: 'stock' } | { type: 'album' } | { type: 'safari' } | { type: 'help' } | { type: 'mute' } | { type: 'turn' } | { type: 'photo' } | { type: 'tab'; index: number };

/**
 * The interface shortcut of a key press (KeyboardEvent.key, letters in either case), or null. Check isFreeKey first.
 * The repeats of a held key are ignored: every shortcut here switches something on or off or picks a tab, so a held E
 * would switch build mode on and off as fast as the key repeats (the camera's zoom, which should repeat, is not here).
 */
export function appShortcutOf({ key, repeat }: { key: string; repeat: boolean }): AppShortcut | null {
  if (repeat) return null;
  const letter = key.toUpperCase();
  for (const [tool, k] of Object.entries(TOOL_KEYS) as [BuildTool, string][]) if (letter === k) return { type: 'tool', tool };
  if (letter === STOCK_KEY) return { type: 'stock' };
  if (letter === ALBUM_KEY) return { type: 'album' };
  if (letter === SAFARI_KEY) return { type: 'safari' };
  if (letter === HELP_KEY) return { type: 'help' };
  if (letter === MUTE_KEY) return { type: 'mute' };
  if (letter === TURN_KEY) return { type: 'turn' };
  if (letter === PHOTO_KEY) return { type: 'photo' };
  if (/^[1-9]$/.test(key)) return { type: 'tab', index: Number(key) - 1 };
  return null;
}

/** The build tool after pressing `pressed`'s key: that tool, or null (build mode off) when it is the active one. */
export function toolAfterKey(current: BuildTool | null, pressed: BuildTool): BuildTool | null {
  return current === pressed ? null : pressed;
}

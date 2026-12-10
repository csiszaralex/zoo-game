/** One press of + or - multiplies the camera zoom by this (or divides it). */
export const ZOOM_KEY_FACTOR = 1.25;

/** The parts of a KeyboardEvent the shortcuts read. */
export interface KeyLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  defaultPrevented: boolean;
  target: EventTarget | null;
}

/** Whether `target` takes typed text: a form field or an editable element, where a letter must not act as a shortcut. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target.closest('input, textarea, select') !== null;
}

/**
 * Whether a modal dialog (aria-modal, e.g. LevelUpDialog) is open. Checked on the document, not on the key's target:
 * a click on the dialog's backdrop moves the focus to the body, and the map behind must still not react.
 */
function modalOpen(): boolean {
  return typeof document !== 'undefined' && document.querySelector('[aria-modal="true"]') !== null;
}

/**
 * Whether a key press is the game's to take as a shortcut: no Ctrl, Cmd or Alt (those belong to the browser), not taken
 * by another handler, not typed into a text field, no modal dialog open. Shift is allowed: a Hungarian keyboard types +
 * with it.
 */
export function isFreeKey(e: KeyLike): boolean {
  return !e.ctrlKey && !e.metaKey && !e.altKey && !e.defaultPrevented && !isTypingTarget(e.target) && !modalOpen();
}

/** What a camera key does (IsoCamera): zoom by `factor` (dollyOut), or pan back to the grid's center. */
export type CameraKey = { type: 'zoom'; factor: number } | { type: 'center' };

/** The camera action of KeyboardEvent.key `key`: + or = zooms in, - zooms out, 0 centres the view; null otherwise. */
export function cameraKeyOf(key: string): CameraKey | null {
  if (key === '+' || key === '=') return { type: 'zoom', factor: ZOOM_KEY_FACTOR };
  if (key === '-') return { type: 'zoom', factor: 1 / ZOOM_KEY_FACTOR };
  if (key === '0') return { type: 'center' };
  return null;
}

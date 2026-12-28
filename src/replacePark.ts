import type { GameState } from './game';
import { copyBefore } from './save/copies';
import { flushSave, initGameStore, now, useGameStore } from './store/gameStore';
import { sync } from './sync';

/**
 * Puts another park in place of the running one as the player asked (a file, an earlier save, a new game), once that has been
 * copied. 'copyFailed': nothing changed; 'saveFailed': the new park runs, but it is not stored yet (the saver keeps trying).
 */
export async function replacePark(kind: 'beforeImport' | 'beforeNew', next: () => GameState): Promise<'done' | 'copyFailed' | 'saveFailed'> {
  try {
    await copyBefore(kind, useGameStore.getState().state, now());
  } catch (err) {
    console.error('Copying the game before replacing it failed', err);
    return 'copyFailed';
  }
  initGameStore(next());
  sync.touch();
  try {
    await flushSave();
    return 'done';
  } catch (err) {
    console.error('Saving the new state failed', err);
    return 'saveFailed';
  }
}

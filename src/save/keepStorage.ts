import type { GameState } from '../game';

/** From this level on there is progress worth keeping. */
const KEEP_FROM_LEVEL = 2;

type KeepableStorage = Pick<StorageManager, 'persisted' | 'persist'>;

/**
 * Gives a function to call with each saved state: it asks the browser once per page, from KEEP_FROM_LEVEL on, not to
 * clear the game's storage when the disk runs low. The browser may ask the player or refuse; the game runs on either way.
 */
export function createStorageKeeper(storage: KeepableStorage | undefined): (state: Pick<GameState, 'level'>) => void {
  let asked = false;
  return ({ level }) => {
    if (asked || !storage?.persist || level < KEEP_FROM_LEVEL) return;
    asked = true;
    storage
      .persisted()
      .then((kept) => kept || storage.persist())
      .catch((err: unknown) => console.warn('Asking to keep the storage failed', err));
  };
}

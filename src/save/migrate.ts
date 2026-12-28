import { SAVE_VERSION, type GameState } from '../game';
import { gameStateSchema } from './schema';
import { from1 } from './versions/from1';

export type RawSave = Record<string, unknown>;

/** A save written by a newer version of the game than this one: it is whole, only this page is old. */
export class NewerSaveError extends Error {
  override name = 'NewerSaveError';
}

/**
 * Step N upgrades a version-N save to version N+1; src/save/versions/README.md says how to add one. A step is never
 * changed once it is live.
 */
const migrations: Partial<Record<number, (save: RawSave) => RawSave>> = {
  1: from1,
};

/**
 * Upgrades a parsed save step by step to SAVE_VERSION, then validates it. Throws on anything invalid, and
 * NewerSaveError on a save of a newer version.
 */
export function migrate(raw: unknown): GameState {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error('save is not an object');
  let save = raw as RawSave;
  let version = save.version;
  if (typeof version !== 'number' || !Number.isInteger(version)) throw new Error('save has no integer version');
  if (version > SAVE_VERSION) throw new NewerSaveError(`save version ${version} is newer than ${SAVE_VERSION}`);
  while (version < SAVE_VERSION) {
    const step = migrations[version];
    if (!step) throw new Error(`no migration from save version ${version}`);
    save = step(save);
    if (save.version !== version + 1) throw new Error(`migration from ${version} did not produce version ${version + 1}`);
    version += 1;
  }
  return gameStateSchema.parse(save);
}

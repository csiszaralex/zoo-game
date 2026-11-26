import type { GameState } from '../game';
import { gameStateSchema } from './schema';

export const CURRENT_VERSION: GameState['version'] = 1;

type RawSave = Record<string, unknown>;

/**
 * Step N upgrades a version-N save to version N+1. Empty while only version 1 exists.
 * Before adding the first real step, back up the pre-migration raw save: the next save overwrites SAVE_KEY.
 */
const migrations: Partial<Record<number, (save: RawSave) => RawSave>> = {};

/** Upgrades a parsed save step by step to CURRENT_VERSION, then validates it. Throws on anything invalid. */
export function migrate(raw: unknown): GameState {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error('save is not an object');
  let save = raw as RawSave;
  let version = save.version;
  if (typeof version !== 'number' || !Number.isInteger(version)) throw new Error('save has no integer version');
  if (version > CURRENT_VERSION) throw new Error(`save version ${version} is newer than ${CURRENT_VERSION}`);
  while (version < CURRENT_VERSION) {
    const step = migrations[version];
    if (!step) throw new Error(`no migration from save version ${version}`);
    save = step(save);
    if (save.version !== version + 1) throw new Error(`migration from ${version} did not produce version ${version + 1}`);
    version += 1;
  }
  return gameStateSchema.parse(save);
}

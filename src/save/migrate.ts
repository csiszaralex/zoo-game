import { getDecoration } from '../data';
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
  return refundOffPathDecor(gameStateSchema.parse(save));
}

/**
 * Street furniture stands on a path tile (DecorationDef.pathOnly). A piece that a save keeps beside the path (lanterns
 * placed before they became path furniture) is taken away and its full cost refunded.
 */
export function refundOffPathDecor(state: GameState): GameState {
  const pathTiles = new Set(state.objects.filter((o) => o.kind === 'path').map((o) => `${o.x},${o.y}`));
  const off = state.objects.filter((o) => o.kind === 'decor' && getDecoration(o.defId).pathOnly && !pathTiles.has(`${o.x},${o.y}`));
  if (off.length === 0) return state;
  const refund = off.reduce((sum, o) => sum + (o.kind === 'decor' ? getDecoration(o.defId).cost : 0), 0);
  return { ...state, coins: state.coins + refund, objects: state.objects.filter((o) => !off.includes(o)) };
}

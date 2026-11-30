import type { GameState } from '../game';
import { migrate } from './migrate';

export function exportSave(state: GameState): Blob {
  return new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
}

/** Parses and migrates an exported save; throws on invalid JSON or an invalid save. */
export async function importSave(file: File): Promise<GameState> {
  return migrate(JSON.parse(await file.text()));
}

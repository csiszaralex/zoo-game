import { exportSave } from '../save/exportImport';
import { storedSave } from '../save/storage';
import { isGameRunning, now, useGameStore } from '../store/gameStore';

/** The local calendar day of a time as YYYY-MM-DD, for file names (sv-SE writes dates that way). */
const localDay = (at: number): string => new Date(at).toLocaleDateString('sv-SE');

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  // Attached while clicked and revoked only after the click's task: some browsers ignore a detached
  // anchor or cancel the download when the URL is revoked synchronously.
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Downloads the current state as `zoo-save-<local date>.json`. */
export function downloadSave(): void {
  downloadBlob(exportSave(useGameStore.getState().state), `zoo-save-${localDay(now())}.json`);
}

/**
 * Downloads the running game, or the stored save as it is when the game never started. Resolves false when there is
 * neither.
 */
export async function downloadAnySave(): Promise<boolean> {
  if (isGameRunning()) {
    downloadSave();
    return true;
  }
  const raw = await storedSave();
  if (raw === null) return false;
  downloadBlob(new Blob([raw], { type: 'application/json' }), `zoo-save-${localDay(now())}.json`);
  return true;
}

/** Downloads an unreadable save exactly as it is stored, as `zoo-save-damaged-<local date of at>.json`. */
export function downloadRaw(raw: string, at: number): void {
  downloadBlob(new Blob([raw], { type: 'application/json' }), `zoo-save-damaged-${localDay(at)}.json`);
}

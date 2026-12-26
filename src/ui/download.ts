import { exportSave } from '../save/exportImport';
import { localDay } from '../save/localDay';
import { storedSave } from '../save/storage';
import { isGameRunning, now, useGameStore } from '../store/gameStore';

export function downloadBlob(blob: Blob, fileName: string): void {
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
  downloadRaw(raw, now(), true);
  return true;
}

/** Downloads a stored save exactly as it is, as `zoo-save-<local date of at>.json`, or `zoo-save-damaged-…` if unreadable. */
export function downloadRaw(raw: string, at: number, readable: boolean): void {
  downloadBlob(new Blob([raw], { type: 'application/json' }), `zoo-save-${readable ? '' : 'damaged-'}${localDay(at)}.json`);
}

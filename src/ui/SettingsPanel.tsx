import { useRef, useState, type ChangeEvent } from 'react';
import type { GameState } from '../game';
import { t } from '../i18n/t';
import { exportSave, importSave } from '../save/exportImport';
import { flushSave, initGameStore, now, useGameStore } from '../store/gameStore';
import { Button } from './Button';
import { Panel } from './Panel';
import { forgetSales, pushToast } from './Toasts';

/** A parsed, valid save waiting for the player to confirm the overwrite. */
interface PendingImport {
  fileName: string;
  state: GameState;
}

/** Downloads the current state as `zoo-save-<local date>.json`. */
function downloadSave(): void {
  const url = URL.createObjectURL(exportSave(useGameStore.getState().state));
  const a = document.createElement('a');
  a.href = url;
  // sv-SE formats a date as YYYY-MM-DD.
  a.download = `zoo-save-${new Date(now()).toLocaleDateString('sv-SE')}.json`;
  // Attached while clicked and revoked only after the click's task: some browsers ignore a detached
  // anchor or cancel the download when the URL is revoked synchronously.
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/**
 * Save export and import. An imported file is validated first (an invalid one only shows an error and
 * leaves the game alone), then the overwrite is confirmed here in the panel, then the state replaces the
 * running game and is written to storage right away.
 */
export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<PendingImport | null>(null);

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    // Cleared so that picking the same file again fires change again.
    input.value = '';
    if (!file) return;
    importSave(file)
      .then((state) => setPending({ fileName: file.name, state }))
      .catch((err: unknown) => {
        console.warn('Import failed', err);
        setPending(null);
        pushToast(t('settings.importFailed'), 'error');
      });
  };

  const confirmImport = () => {
    if (!pending) return;
    initGameStore(pending.state);
    forgetSales();
    setPending(null);
    flushSave()
      .then(() => pushToast(t('settings.imported')))
      .catch((err: unknown) => {
        console.error('Saving the imported game failed', err);
        pushToast(t('settings.saveFailed'), 'error');
      });
  };

  return (
    <Panel title={t('settings.title')} icon="settings" onClose={onClose}>
      <section className="flex flex-col gap-1">
        <Button onClick={downloadSave}>{t('settings.export')}</Button>
        <p className="text-xs font-semibold text-ink-soft">{t('settings.exportHint')}</p>
      </section>
      <section className="flex flex-col gap-1">
        <Button onClick={() => fileInput.current?.click()}>{t('settings.import')}</Button>
        <p className="text-xs font-semibold text-ink-soft">{t('settings.importHint')}</p>
        <input ref={fileInput} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
      </section>
      {pending && (
        <section className="flex flex-col gap-2 rounded-card bg-sun-soft p-2.5 ring-1 ring-sun">
          <p className="text-sm font-semibold">{t('settings.confirmImport', { file: pending.fileName })}</p>
          <div className="flex gap-2">
            <Button className="flex-1" variant="primary" onClick={confirmImport}>
              {t('settings.confirm')}
            </Button>
            <Button className="flex-1" onClick={() => setPending(null)}>
              {t('settings.cancel')}
            </Button>
          </div>
        </section>
      )}
      <section className="mt-auto flex flex-col gap-1 border-t-2 border-edge pt-3 text-sm">
        <h3 className="font-extrabold">{t('settings.creditsTitle')}</h3>
        <p className="font-semibold text-ink-soft">{t('settings.credits')}</p>
      </section>
    </Panel>
  );
}

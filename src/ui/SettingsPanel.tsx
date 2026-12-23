import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { GameState } from '../game';
import { t } from '../i18n/t';
import { copyBeforeImport, listCopies, type SaveCopy } from '../save/copies';
import { importSave } from '../save/exportImport';
import { flushSave, initGameStore, now, useGameStore } from '../store/gameStore';
import { Button } from './Button';
import { downloadRaw, downloadSave } from './download';
import { Panel, PanelSection } from './Panel';
import { forgetSales, pushToast } from './Toasts';

/** A parsed, valid save waiting for the player to confirm the overwrite. */
interface PendingImport {
  /** The file's name, or what a copy is listed as. */
  name: string;
  state: GameState;
}

const copyName = (copy: SaveCopy) =>
  t(`settings.copy.${copy.kind}`, { date: new Date(copy.at).toLocaleString('hu-HU', { dateStyle: 'medium', timeStyle: 'short' }) });

/**
 * Save export and import, and the earlier saves kept beside the current one (listCopies). An imported file is validated
 * first (an invalid one only shows an error and leaves the game alone), then the overwrite is confirmed here in the
 * panel, then the running game is copied (copyBeforeImport), and only then does the state replace it and get written to
 * storage right away. Restoring a copy goes the same way.
 */
export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [copies, setCopies] = useState<SaveCopy[]>([]);
  const refreshCopies = useCallback(() => {
    listCopies()
      .then(setCopies)
      .catch((err: unknown) => console.error('Listing the earlier saves failed', err));
  }, []);
  useEffect(refreshCopies, [refreshCopies]);

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    // Cleared so that picking the same file again fires change again.
    input.value = '';
    if (!file) return;
    importSave(file)
      .then((state) => setPending({ name: file.name, state }))
      .catch((err: unknown) => {
        console.warn('Import failed', err);
        setPending(null);
        pushToast(t('settings.importFailed'), 'error');
      });
  };

  const confirmImport = async () => {
    if (!pending) return;
    setPending(null);
    try {
      await copyBeforeImport(useGameStore.getState().state, now());
    } catch (err) {
      console.error('Copying the game before the import failed', err);
      pushToast(t('settings.copyFailed'), 'error');
      return;
    }
    initGameStore(pending.state);
    forgetSales();
    refreshCopies();
    try {
      await flushSave();
      pushToast(t('settings.imported'));
    } catch (err) {
      console.error('Saving the imported game failed', err);
      pushToast(t('settings.saveFailed'), 'error');
    }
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
          <p className="text-sm font-semibold">{t('settings.confirmImport', { name: pending.name })}</p>
          <div className="flex gap-2">
            <Button className="flex-1" variant="primary" onClick={() => void confirmImport()}>
              {t('settings.confirm')}
            </Button>
            <Button className="flex-1" onClick={() => setPending(null)}>
              {t('settings.cancel')}
            </Button>
          </div>
        </section>
      )}
      {copies.length > 0 && (
        <PanelSection title={t('settings.copiesTitle')}>
          {copies.map((copy) => {
            const { state } = copy;
            return (
              <div key={copy.key} className="flex flex-col gap-2 rounded-card p-2.5 ring-1 ring-edge">
                <div>
                  <p className="text-sm font-semibold">{copyName(copy)}</p>
                  <p className="text-xs font-semibold text-ink-soft">
                    {state ? t('settings.copyInfo', { level: state.level, coins: state.coins }) : t('settings.unreadable')}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button className="flex-1" onClick={() => downloadRaw(copy.raw, copy.at, state !== null)}>
                    {t('settings.download')}
                  </Button>
                  {state && (
                    <Button className="flex-1" onClick={() => setPending({ name: copyName(copy), state })}>
                      {t('settings.restore')}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </PanelSection>
      )}
      <section className="mt-auto flex flex-col gap-1 border-t-2 border-edge pt-3 text-sm">
        <h3 className="font-extrabold">{t('settings.creditsTitle')}</h3>
        <p className="font-semibold text-ink-soft">{t('settings.credits')}</p>
      </section>
    </Panel>
  );
}

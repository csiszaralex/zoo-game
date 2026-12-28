import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { GameState } from '../game';
import { t } from '../i18n/t';
import { replacePark } from '../replacePark';
import { listCopies, type SaveCopy } from '../save/copies';
import { importSave } from '../save/exportImport';
import { NewerSaveError } from '../save/migrate';
import { newGame } from '../save/storage';
import { now } from '../store/gameStore';
import { sync } from '../sync';
import { Button } from './Button';
import { downloadRaw, downloadSave } from './download';
import { PanelSection } from './Panel';
import { Question } from './Question';
import { pushToast } from './Toasts';

/** A parsed, valid save waiting for the player to confirm the overwrite. */
interface PendingImport {
  /** The key of the copy it is, or null for a file; the question stands where it was asked. */
  copy: string | null;
  /** The file's name, or what a copy is listed as. */
  name: string;
  state: GameState;
}

const copyName = (copy: SaveCopy) =>
  t(`settings.copy.${copy.kind}`, { date: new Date(copy.at).toLocaleString('hu-HU', { dateStyle: 'medium', timeStyle: 'short' }) });

/**
 * Save export and import, and the earlier saves kept beside the current one (listCopies). An imported file is validated
 * first (an invalid one only shows an error and leaves the game alone), then the overwrite is confirmed under the
 * button that asked for it, then it replaces the running game (replacePark). Restoring a copy and starting a new
 * game go the same way.
 */
export function SavesSection({ onNewGame }: { onNewGame: () => void }) {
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
      .then((state) => setPending({ copy: null, name: file.name, state }))
      .catch((err: unknown) => {
        console.warn('Import failed', err);
        setPending(null);
        pushToast(t(err instanceof NewerSaveError ? 'settings.importNewer' : 'settings.importFailed'), 'error');
      });
  };

  /** Puts another game in place of the running one (replacePark) and says how that went; whether it did. */
  const replaceGame = async (kind: 'beforeImport' | 'beforeNew', next: () => GameState, done: string): Promise<boolean> => {
    const result = await replacePark(kind, next);
    if (result === 'done') pushToast(done);
    else pushToast(t(`settings.${result}`), 'error');
    if (result === 'copyFailed') return false;
    refreshCopies();
    return true;
  };

  const confirmImport = async () => {
    if (!pending) return;
    setPending(null);
    await replaceGame('beforeImport', () => pending.state, t('settings.imported'));
  };

  const question = pending && (
    <Question yes={t('settings.confirm')} onYes={() => void confirmImport()} onNo={() => setPending(null)}>
      {t('settings.confirmImport', { name: pending.name })}
    </Question>
  );

  return (
    <>
      <section className="flex flex-col gap-1">
        <Button onClick={downloadSave}>{t('settings.export')}</Button>
        <p className="text-xs font-semibold text-ink-soft">{t('settings.exportHint')}</p>
      </section>
      <section className="flex flex-col gap-1">
        <Button onClick={() => fileInput.current?.click()}>{t('settings.import')}</Button>
        <p className="text-xs font-semibold text-ink-soft">{t('settings.importHint')}</p>
        <input ref={fileInput} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
        {pending?.copy === null && question}
      </section>
      {copies.length > 0 && (
        <details>
          <summary className="cursor-pointer rounded-control py-2 font-extrabold focus-visible:outline-3 focus-visible:outline-sun">{t('settings.copiesTitle', { count: copies.length })}</summary>
          <div className="flex flex-col gap-2">
            {copies.map((copy) => {
              const state = typeof copy.state === 'string' ? null : copy.state;
              return (
                <div key={copy.key} className="flex flex-col gap-2 rounded-card p-2.5 ring-1 ring-edge">
                  <div>
                    <p className="text-sm font-semibold">{copyName(copy)}</p>
                    <p className="text-xs font-semibold text-ink-soft">
                      {state ? t('settings.copyInfo', { level: state.level, coins: state.coins }) : t(copy.state === 'newer' ? 'settings.newer' : 'settings.unreadable')}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button className="flex-1" onClick={() => downloadRaw(copy.raw, copy.at, copy.state !== 'corrupt')}>
                      {t('settings.download')}
                    </Button>
                    {state && (
                      <Button className="flex-1" onClick={() => setPending({ copy: copy.key, name: copyName(copy), state })}>
                        {t('settings.restore')}
                      </Button>
                    )}
                  </div>
                  {pending?.copy === copy.key && question}
                </div>
              );
            })}
          </div>
        </details>
      )}
      <NewGameSection
        onStart={async () => {
          if (await replaceGame('beforeNew', () => newGame(now()), t('newGame.started'))) onNewGame();
        }}
      />
    </>
  );
}

/** Starting over, asked twice. */
function NewGameSection({ onStart }: { onStart: () => Promise<void> }) {
  const signedIn = sync.use((s) => s.account === 'in');
  const [asked, setAsked] = useState<'no' | 'once' | 'twice'>('no');
  return (
    <PanelSection sub title={t('newGame.title')}>
      {asked === 'no' ? (
        <Button onClick={() => setAsked('once')}>{t('newGame.ask')}</Button>
      ) : (
        <Question
          yes={t(asked === 'once' ? 'newGame.first' : 'newGame.second')}
          variant={asked === 'once' ? 'plain' : 'danger'}
          onYes={() => {
            setAsked(asked === 'once' ? 'twice' : 'no');
            if (asked === 'twice') void onStart();
          }}
          onNo={() => setAsked('no')}
        >
          {t('newGame.explain')} {signedIn && t('newGame.everywhere')}
        </Question>
      )}
    </PanelSection>
  );
}

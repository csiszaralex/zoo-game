import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { GameState } from '../game';
import { t } from '../i18n/t';
import { setDay, useDaySettings } from '../render/daySetting';
import { setSeason, useSeasonSettings } from '../render/seasonSetting';
import { QUALITY_CHOICES, setQualityChoice, useAutoLevel, useQualitySettings } from '../render/quality';
import { copyBeforeImport, listCopies, type SaveCopy } from '../save/copies';
import { importSave } from '../save/exportImport';
import { playCue } from '../sound/player';
import { setSound, useSoundSettings } from '../sound/settings';
import { flushSave, initGameStore, now, useGameStore } from '../store/gameStore';
import { Button } from './Button';
import { downloadRaw, downloadSave } from './download';
import { Panel, PanelSection } from './Panel';
import { MUTE_KEY } from './shortcuts';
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
      <SoundSection />
      <DaySection />
      <SeasonSection />
      <QualitySection />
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

/** The two volumes and muting (src/sound/settings.ts). Letting go of the effects slider plays one, to hear how loud it is. */
function SoundSection() {
  const { ambience, effects, muted } = useSoundSettings();
  return (
    <PanelSection title={t('sound.title')}>
      <VolumeSlider label={t('sound.ambience')} value={ambience} onChange={(v) => setSound({ ambience: v })} />
      <VolumeSlider label={t('sound.effects')} value={effects} onChange={(v) => setSound({ effects: v })} onRelease={() => playCue({ effect: 'coin' })} />
      <Button pressed={muted} onClick={() => setSound({ muted: !muted })}>
        {t('sound.mute', { key: MUTE_KEY })}
      </Button>
    </PanelSection>
  );
}

/** Keeping the park in daylight (src/render/daySetting.ts). */
function DaySection() {
  const { alwaysDay } = useDaySettings();
  return (
    <PanelSection title={t('day.title')}>
      <Button pressed={alwaysDay} onClick={() => setDay({ alwaysDay: !alwaysDay })}>
        {t('day.always')}
      </Button>
      <p className="text-xs font-semibold text-ink-soft">{t('day.hint')}</p>
    </PanelSection>
  );
}

/** Keeping the land around the park in its summer green (src/render/season.ts). */
function SeasonSection() {
  const { alwaysSummer } = useSeasonSettings();
  return (
    <PanelSection title={t('season.title')}>
      <Button pressed={alwaysSummer} onClick={() => setSeason({ alwaysSummer: !alwaysSummer })}>
        {t('season.always')}
      </Button>
      <p className="text-xs font-semibold text-ink-soft">{t('season.hint')}</p>
    </PanelSection>
  );
}

/** How finely the park is drawn (src/render/quality.ts). */
function QualitySection() {
  const { choice } = useQualitySettings();
  const { level } = useAutoLevel();
  return (
    <PanelSection title={t('quality.title')}>
      <div className="grid grid-cols-2 gap-2">
        {QUALITY_CHOICES.map((c) => (
          <Button key={c} pressed={c === choice} onClick={() => setQualityChoice({ choice: c })}>
            {t(`quality.${c}`)}
          </Button>
        ))}
      </div>
      <p className="text-xs font-semibold text-ink-soft">
        {t('quality.hint')} {choice === 'auto' && t('quality.autoNow', { level: t(`quality.${level}`).toLowerCase() })}
      </p>
    </PanelSection>
  );
}

function VolumeSlider({ label, value, onChange, onRelease }: { label: string; value: number; onChange: (v: number) => void; onRelease?: () => void }) {
  return (
    <label className="flex min-h-11 items-center gap-3 text-sm font-bold">
      <span className="w-24">{label}</span>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={Math.round(value * 100)}
        onChange={(e) => onChange(Number(e.currentTarget.value) / 100)}
        onPointerUp={(e) => {
          // The game's shortcuts wait while a form field has the focus (isFreeKey).
          e.currentTarget.blur();
          onRelease?.();
        }}
        onKeyUp={onRelease}
        className="h-11 min-w-0 flex-1 cursor-pointer accent-leaf"
      />
    </label>
  );
}

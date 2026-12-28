import type { ReactNode } from 'react';
import { t } from '../i18n/t';
import { setDay, useDaySettings } from '../render/daySetting';
import { setSeason, useSeasonSettings } from '../render/seasonSetting';
import { QUALITY_CHOICES, setQualityChoice, useAutoLevel, useQualitySettings } from '../render/quality';
import { install, useInstallable } from '../offline';
import { playCue } from '../sound/player';
import { setSound, useSoundSettings } from '../sound/settings';
import { TEXT_SIZES, setLessMotion, setTextSize, useLessMotion, useViewSettings } from '../store/viewSettings';
import { AccountSection } from './AccountSection';
import { Button } from './Button';
import { Icon } from './Icon';
import { Panel, PanelSection } from './Panel';
import { SavesSection } from './SavesSection';
import { HELP_KEY, MUTE_KEY } from './shortcuts';

/** Everything the player can set, in groups by what it is about; the saves and starting over are in SavesSection. */
export function SettingsPanel({ onHelp, onClose }: { onHelp: () => void; onClose: () => void }) {
  return (
    <Panel title={t('settings.title')} icon="settings" onClose={onClose}>
      <Button onClick={onHelp}>
        <span className="flex items-center gap-1.5">
          <Icon name="help" className="size-5" />
          {t('settings.help', { key: HELP_KEY })}
        </span>
      </Button>
      <Group title={t('sound.title')}>
        <SoundSection />
      </Group>
      <Group title={t('settings.looks')}>
        <TextSizeSection />
        <MotionSection />
        <DaySection />
        <SeasonSection />
        <QualitySection />
      </Group>
      <Group title={t('settings.saves')}>
        <AccountSection />
        <SavesSection onNewGame={onClose} />
      </Group>
      <Group title={t('settings.about')}>
        <InstallSection />
        <Credits />
      </Group>
    </Panel>
  );
}

/** A part of the panel under a heading of its own. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3 border-t-2 border-edge pt-3">
      <h3 className="text-lg font-extrabold text-leaf-dark">{title}</h3>
      {children}
    </section>
  );
}

function Credits() {
  return (
    <div className="flex flex-col gap-1 text-sm">
      <h4 className="font-extrabold">{t('settings.creditsTitle')}</h4>
      <p className="font-semibold text-ink-soft">{t('settings.credits')}</p>
      {/* Written by the build (vite.config.ts), so the development server has no such file. */}
      <a href="/licenses.txt" target="_blank" rel="noreferrer" className="self-start font-bold text-leaf-dark underline">
        {t('settings.creditsLibraries')}
      </a>
    </div>
  );
}

/** The game as an app of its own, where the browser offers it (src/offline). */
function InstallSection() {
  if (!useInstallable()) return null;
  return (
    <section className="flex flex-col gap-1">
      <Button onClick={() => void install()}>{t('install.button')}</Button>
      <p className="text-xs font-semibold text-ink-soft">{t('install.hint')}</p>
    </section>
  );
}

/** The two volumes and muting (src/sound/settings.ts). Letting go of the effects slider plays one, to hear how loud it is. */
function SoundSection() {
  const { ambience, effects, muted } = useSoundSettings();
  return (
    <PanelSection>
      <VolumeSlider label={t('sound.ambience')} value={ambience} onChange={(v) => setSound({ ambience: v })} />
      <VolumeSlider label={t('sound.effects')} value={effects} onChange={(v) => setSound({ effects: v })} onRelease={() => playCue({ effect: 'coin' })} />
      <Button pressed={muted} onClick={() => setSound({ muted: !muted })}>
        {t('sound.mute', { key: MUTE_KEY })}
      </Button>
    </PanelSection>
  );
}

/** How large the interface's text is (src/store/viewSettings.ts). */
function TextSizeSection() {
  const { textSize } = useViewSettings();
  return (
    <PanelSection sub title={t('textSize.title')}>
      <div className="grid grid-cols-3 gap-2">
        {TEXT_SIZES.map((size) => (
          <Button key={size} pressed={size === textSize} onClick={() => setTextSize(size)}>
            {t(`textSize.${size}`)}
          </Button>
        ))}
      </div>
    </PanelSection>
  );
}

/** Whether decorative motion is off (src/store/viewSettings.ts). */
function MotionSection() {
  const less = useLessMotion();
  return (
    <PanelSection sub title={t('motion.title')}>
      <Button pressed={less} onClick={() => setLessMotion(!less)}>
        {t('motion.less')}
      </Button>
      <p className="text-xs font-semibold text-ink-soft">{t('motion.hint')}</p>
    </PanelSection>
  );
}

/** Keeping the park in daylight (src/render/daySetting.ts). */
function DaySection() {
  const { alwaysDay } = useDaySettings();
  return (
    <PanelSection sub title={t('day.title')}>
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
    <PanelSection sub title={t('season.title')}>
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
    <PanelSection sub title={t('quality.title')}>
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

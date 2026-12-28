import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n/t';
import { sync } from '../sync';
import { Button } from './Button';
import { Price } from './Cards';
import { useDialogTurn } from './dialogs';
import { useFocusTrap } from './focusTrap';
import { CardAlert } from './ScreenCard';
import { forgetSales } from './Toasts';

const playedFormat = new Intl.DateTimeFormat('hu-HU', { dateStyle: 'medium', timeStyle: 'short' });

/** Asks which park goes on when both this device's and the server's were played since they last met. It can be put off only when the answer could not be carried out. */
export function ParkChoice() {
  const choice = sync.use((s) => (s.later ? null : s.choice));
  return choice && <Choice {...choice} />;
}

interface Park {
  level: number;
  coins: number;
  playedAt: number;
}

function Choice({ here, there }: { here: Park & { since: number | null }; there: Park }) {
  const [phase, setPhase] = useState<'idle' | 'busy' | 'failed'>('idle');
  const card = useRef<HTMLDivElement>(null);
  // First in the order of the dialogs, so it need not ask: the others and the toasts wait for it.
  useDialogTurn('choice');
  useFocusTrap(card);
  useEffect(() => {
    card.current?.focus();
    // The game's shortcuts wait for the answer: App listens on window, after document.
    const onKey = (e: KeyboardEvent) => e.stopPropagation();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const pick = (which: 'here' | 'there') => {
    setPhase('busy');
    sync.choose(which).then(
      () => which === 'there' && forgetSales(),
      (err: unknown) => {
        console.warn('Going on with the chosen park failed', err);
        setPhase('failed');
      },
    );
  };
  // One click on a device that slept through the other's play makes its park the last played, but not the one further on.
  const late = here.since !== null && here.since > there.playedAt ? here.since : null;
  const newer = here.playedAt >= there.playedAt ? 'here' : 'there';
  return (
    <div className="absolute inset-0 z-30 grid place-items-center overflow-y-auto bg-ink/60 p-4" role="dialog" aria-modal aria-labelledby="choice-title">
      <div ref={card} tabIndex={-1} className="flex w-full max-w-xl flex-col gap-3 rounded-board border-4 border-leaf bg-board p-5 text-ink shadow-board outline-none">
        <h2 id="choice-title" className="text-xl font-extrabold">
          {t('choice.title')}
        </h2>
        <p className="text-sm font-semibold">{t('choice.text')}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {(['here', 'there'] as const).map((which) => {
            const park = which === 'here' ? here : there;
            return (
              <section key={which} aria-label={t(`choice.${which}`)} className="flex flex-col gap-1.5 rounded-card bg-mint p-3 ring-1 ring-edge">
                <h3 className="font-extrabold">{t(`choice.${which}`)}</h3>
                <p className="text-sm font-bold">{t('choice.level', { level: park.level })}</p>
                <Price coins={Math.floor(park.coins)} />
                <p className="text-xs font-semibold text-ink-soft">
                  {t('choice.played', { date: playedFormat.format(park.playedAt) })}
                  {late === null && which === newer && here.playedAt !== there.playedAt && ` ${t('choice.newer')}`}
                </p>
                {late !== null && which === 'here' && <p className="text-xs font-bold">{t('choice.late', { date: playedFormat.format(late) })}</p>}
                <Button className="mt-auto" variant="primary" disabled={phase === 'busy'} onClick={() => pick(which)}>
                  {t('choice.pick')}
                </Button>
              </section>
            );
          })}
        </div>
        <p className="text-xs font-semibold text-ink-soft">{t('choice.copy')}</p>
        {phase === 'failed' && (
          <>
            <CardAlert>{t('choice.failed')}</CardAlert>
            <Button onClick={sync.putOff}>{t('choice.later')}</Button>
          </>
        )}
      </div>
    </div>
  );
}

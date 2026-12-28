import { useState } from 'react';
import { FIRST_STEPS, FIRST_STEPS_PREMIUM, FIRST_STEP_COINS } from '../data';
import { formatNumber, t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { Button } from './Button';
import { runCommand } from './command';
import { firstStepText, meanwhile } from './firstSteps';
import { Icon } from './Icon';
import { useNow } from './useNow';

/**
 * The first steps of a new game, one at a time: what to do next, how, and what it pays. It stands under the build
 * button and lets the clicks beside it through. Hiding it ends the list for good, so it asks first. While the cub is waited
 * for, it names a goal to go on with.
 */
export function FirstStepsCard() {
  const state = useGameStore((s) => s.state);
  const at = useNow();
  const [asked, setAsked] = useState(false);
  const text = firstStepText(state, at);
  if (!text) return null;
  const goal = meanwhile(state);
  const last = text.number === FIRST_STEPS.length;
  return (
    <section
      aria-label={t('firstSteps.title')}
      className="pointer-events-auto absolute top-24 left-2 flex w-60 flex-col gap-1.5 rounded-board border-4 border-leaf bg-board p-3 text-ink shadow-board"
    >
      <p className="text-xs font-bold text-ink-soft">
        {t('firstSteps.title')} · {text.number}/{FIRST_STEPS.length}
      </p>
      {/* A new step pops in, so the player notices the change. */}
      <div key={text.step} className="flex animate-pop-in flex-col gap-1 motion-reduce:animate-none" aria-live="polite">
        <h2 className="text-base leading-tight font-extrabold">{text.title}</h2>
        <p className="text-sm font-semibold text-ink-soft">{text.hint}</p>
        {goal && <p className="rounded-card bg-mint/60 p-2 text-sm font-bold ring-1 ring-edge">{t('firstSteps.meanwhile', { goal })}</p>}
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1 text-sm font-extrabold tabular-nums">
          <Icon name="coin" className="size-5" />+{formatNumber(FIRST_STEP_COINS)}
          {last && (
            <>
              <Icon name="premium" className="ml-1 size-5" />+{formatNumber(FIRST_STEPS_PREMIUM)}
            </>
          )}
        </span>
        {!asked && <Button onClick={() => setAsked(true)}>{t('firstSteps.skip')}</Button>}
      </div>
      {asked && (
        <div className="flex flex-col gap-2 rounded-card bg-sun-soft p-2 ring-1 ring-sun">
          <p className="text-sm font-semibold">{t('firstSteps.skipAsk')}</p>
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => runCommand({ type: 'skipFirstSteps' })}>
              {t('firstSteps.skipSure')}
            </Button>
            <Button className="flex-1" variant="primary" onClick={() => setAsked(false)}>
              {t('firstSteps.keep')}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

import { useEffect, useRef, type CSSProperties } from 'react';
import type { Unlock } from '../data';
import { defName, formatNumber, t } from '../i18n/t';
import { ARROW_KEYS_UI_ATTR } from '../render/view';
import { useGameStore } from '../store/gameStore';
import { Button } from './Button';
import { Portrait } from './Cards';
import { confettiPieces } from './confetti';
import { Icon } from './Icon';
import { defIcon } from './icons';
import { dismissLevelUp, recordLevelUp, summaryUnlocks, useLevelUpStore } from './levelUp';

/** The picture of an unlock: a species its portrait, anything else its definition's icon (defIcon). */
function UnlockPicture({ unlock }: { unlock: Unlock }) {
  if (unlock.kind === 'species') return <Portrait speciesId={unlock.id} className="size-14" />;
  return (
    <span className="grid size-14 place-items-center rounded-card bg-mint ring-2 ring-edge">
      <Icon name={defIcon(unlock.kind, unlock.id)} className="size-9" />
    </span>
  );
}

/** The pieces of one burst; computed once, they are the same for every level-up. */
const CONFETTI = confettiPieces(28);

/**
 * A burst of confetti from the level chip. Not for screen readers; hidden with reduced motion. A new key on it (a
 * further level-up joining the dialog) throws it again.
 */
function Confetti() {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-16 flex justify-center motion-reduce:hidden" aria-hidden>
      {CONFETTI.map((p, i) => (
        <span
          key={i}
          className={`absolute h-3 w-2 animate-confetti rounded-sm ${p.color}`}
          style={{ '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, '--rot': `${p.rot}deg`, animationDelay: `${p.delayMs}ms` } as CSSProperties}
        />
      ))}
    </div>
  );
}

/**
 * Centre dialog after a level-up: the new level, the rewards and what the reached levels unlocked. Several level-ups
 * in a row join one dialog (recordLevelUp). It stays until "Szuper", Enter or Escape; it takes Escape on document,
 * before App's listener on window, so App does not also close a panel or leave a mode (as LevelBadge does).
 */
export function LevelUpDialog() {
  const summary = useLevelUpStore((s) => s.summary);
  const ok = useRef<HTMLButtonElement>(null);
  useEffect(() => useGameStore.getState().subscribeEvents(recordLevelUp), []);

  useEffect(() => {
    if (!summary) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== 'Escape' && e.key !== 'Enter') || e.defaultPrevented) return;
      e.preventDefault();
      dismissLevelUp();
    };
    document.addEventListener('keydown', onKey);
    // The focus moves into the dialog, so Space presses "Szuper" and Tab does not start behind the backdrop.
    ok.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [summary]);

  if (!summary) return null;
  const unlocks = summaryUnlocks(summary);
  return (
    // ARROW_KEYS_UI_ATTR: while the focus is in the dialog the arrow keys do not pan the map behind it.
    <div
      className="pointer-events-auto absolute inset-0 z-20 grid animate-fade-in place-items-center bg-ink/40 p-4 motion-reduce:animate-none"
      role="dialog"
      aria-modal
      aria-labelledby="level-up-title"
      {...{ [ARROW_KEYS_UI_ATTR]: '' }}
    >
      {/* The card pops in, and the confetti flies over it (outside its overflow-hidden, so the burst is not cut off).
          min-h-0: as the grid item this wrapper would otherwise grow to its content, and a long unlock list would push
          the button off screen instead of scrolling. */}
      <div className="relative flex max-h-full min-h-0 w-full max-w-md animate-pop-in flex-col motion-reduce:animate-none">
        <div className="flex max-h-full min-h-0 w-full flex-col overflow-hidden rounded-board border-4 border-leaf bg-board text-ink shadow-board">
          <div className="flex flex-col items-center gap-1 bg-leaf px-4 py-3 text-white">
            <h2 id="level-up-title" className="text-2xl font-extrabold">
              {t('levelUp.title')}
            </h2>
            <span
              key={summary.toLevel}
              className="animate-pop-in rounded-full bg-white px-4 py-1 text-lg font-extrabold text-leaf [animation-delay:200ms] motion-reduce:animate-none"
            >
              {t('hud.level', { level: summary.toLevel })}
            </span>
          </div>
          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto p-4">
            <section className="flex flex-col items-center gap-2">
              <h3 className="text-sm font-extrabold text-ink-soft">{t('levelUp.reward')}</h3>
              <div className="flex items-center gap-4 text-lg font-extrabold">
                <span className="inline-flex items-center gap-1">
                  <Icon name="coin" className="size-7" />+{formatNumber(summary.coins)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Icon name="premium" className="size-7" />+{formatNumber(summary.premium)}
                </span>
              </div>
            </section>
            {unlocks.length > 0 && (
              <section className="flex flex-col items-center gap-2">
                <h3 className="text-sm font-extrabold text-ink-soft">{t('levelUp.unlocked')}</h3>
                <ul className="grid w-full grid-cols-3 gap-3">
                  {unlocks.map((u) => (
                    <li key={`${u.kind}:${u.id}`} className="flex flex-col items-center gap-1 text-center">
                      <UnlockPicture unlock={u} />
                      <span className="text-xs font-bold">{defName(u.kind, u.id)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
          {/* Outside the scrolling list, so the button stays on screen however many unlocks there are. */}
          <div className="flex shrink-0 justify-center border-t-2 border-edge p-3">
            <Button ref={ok} onClick={dismissLevelUp} variant="primary" shape="wide">
              {t('levelUp.ok')}
            </Button>
          </div>
        </div>
        <Confetti key={summary.toLevel} />
      </div>
    </div>
  );
}

import { useEffect, type CSSProperties } from 'react';
import type { Unlock } from '../data';
import { defName, formatNumber, t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { Portrait } from './Cards';
import { confettiPieces } from './confetti';
import { Dialog } from './Dialog';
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
 * in a row join one dialog (recordLevelUp).
 */
export function LevelUpDialog() {
  const summary = useLevelUpStore((s) => s.summary);
  useEffect(() => useGameStore.getState().subscribeEvents(recordLevelUp), []);

  if (!summary) return null;
  const unlocks = summaryUnlocks(summary);
  return (
    <Dialog
      id="level-up-title"
      title={t('levelUp.title')}
      badge={
        <span
          key={summary.toLevel}
          className="animate-pop-in rounded-full bg-white px-4 py-1 text-lg font-extrabold text-leaf [animation-delay:200ms] motion-reduce:animate-none"
        >
          {t('hud.level', { level: summary.toLevel })}
        </span>
      }
      okLabel={t('levelUp.ok')}
      onClose={dismissLevelUp}
      over={<Confetti key={summary.toLevel} />}
    >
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
    </Dialog>
  );
}

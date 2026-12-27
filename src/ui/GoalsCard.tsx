import { GOAL_COINS } from '../data';
import { goalCoins, openTraitChoice } from '../game';
import { t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { Button } from './Button';
import { Price } from './Cards';
import { currentGoal, goalTitle } from './goals';
import { Icon } from './Icon';
import { useNow } from './useNow';

/** The goal for now under the build button once the first steps are over; a click opens the goals panel. Above it a button while a trait waits to be picked. */
export function GoalsCard({ onOpen, onTraits }: { onOpen: () => void; onTraits: () => void }) {
  const state = useGameStore((s) => s.state);
  const at = useNow();
  if (state.firstSteps !== null) return null;
  const current = currentGoal(state);
  return (
    <div className="pointer-events-auto absolute top-24 left-2 flex w-48 flex-col gap-2">
      {openTraitChoice(state) && (
        <Button variant="primary" onClick={onTraits}>
          <span className="flex items-center gap-2">
            <Icon name="trait" className="size-6" />
            {t('traits.waiting')}
          </span>
        </Button>
      )}
      <Button shape="card" onClick={onOpen}>
        <span className="flex items-center justify-between gap-2 text-xs text-ink-soft">
          {t('goals.now')}
          {current && <Price coins={current.goal.scope === 'opening' ? GOAL_COINS : goalCoins(state, at)} gain />}
        </span>
        <span className="text-left leading-tight">{current ? goalTitle(current.goal) : t('goals.rest')}</span>
        {current && current.target > 1 && <GoalBar {...current} />}
      </Button>
    </div>
  );
}

/** How far a goal is: a bar and "2 / 3". */
export function GoalBar({ progress, target }: { progress: number; target: number }) {
  return (
    <span className="flex items-center gap-2 text-xs tabular-nums text-ink-soft">
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-mint ring-1 ring-edge">
        <span className="block h-full rounded-full bg-leaf" style={{ width: `${(progress / target) * 100}%` }} />
      </span>
      {progress} / {target}
    </span>
  );
}

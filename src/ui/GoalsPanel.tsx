import type { ReactNode } from 'react';
import { GOAL_COINS, NOW_GOALS_PER_DAY, OWN_GOAL_PREMIUM, TRAIT_CHOICES, WEEK_GOAL_PREMIUM } from '../data';
import { goalCoins, goalDone, openTraitChoice, ownGoalChoices, ownGoalSpecies, type DoneGoal, type OwnGoal } from '../game';
import { t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { Button } from './Button';
import { Locked, Portrait, Price } from './Cards';
import { blockedReason, runCommand } from './command';
import { GoalBar } from './GoalsCard';
import { currentGoal, goalTitle, ownGoalName, ownGoalStatus } from './goals';
import { Icon } from './Icon';
import { Panel, PanelSection } from './Panel';
import { useNow } from './useNow';

/** The goal for now, the one for the week, and the player's own: a species or a colour variant to pick from those the zoo never had. */
export function GoalsPanel({ onTraits, onClose }: { onTraits: () => void; onClose: () => void }) {
  const state = useGameStore((s) => s.state);
  const at = useNow();
  const current = currentGoal(state);
  const { week, own } = state.goals;
  return (
    <Panel title={t('goals.title')} icon="xp" onClose={onClose}>
      <PanelSection title={t('goals.now')}>
        {current ? (
          <Goal {...current} reward={<Price coins={current.goal.scope === 'opening' ? GOAL_COINS : goalCoins(state, at)} gain />} swap="now" />
        ) : (
          <Rest text={t('goals.restHint', { count: NOW_GOALS_PER_DAY })} />
        )}
      </PanelSection>
      <PanelSection title={t('goals.week')}>
        {week && !goalDone(week) ? (
          <Goal goal={{ scope: 'week', kind: week.kind, target: week.target }} {...week} reward={<Premium amount={WEEK_GOAL_PREMIUM} />} swap="week" />
        ) : (
          <Rest text={t('goals.weekRest')} />
        )}
      </PanelSection>
      <PanelSection title={t('goals.own')}>{own ? <Own own={own} /> : <OwnChoices />}</PanelSection>
      {state.level >= TRAIT_CHOICES[0]!.level && (
        <PanelSection title={t('traits.title')}>
          <Button onClick={onTraits}>
            <span className="flex items-center gap-2">
              <Icon name="trait" className="size-6" />
              {t(openTraitChoice(state) ? 'traits.waiting' : 'traits.show')}
            </span>
          </Button>
        </PanelSection>
      )}
    </Panel>
  );
}

const CARD = 'flex flex-col gap-2 rounded-card bg-mint/60 p-2.5 ring-1 ring-edge';

const Rest = ({ text }: { text: string }) => <p className={`${CARD} text-sm font-semibold text-ink-soft`}>{text}</p>;

function Premium({ amount }: { amount: number }) {
  return (
    <span className="inline-flex items-center gap-1 font-extrabold tabular-nums">
      <Icon name="premium" className="size-4" />+{amount}
    </span>
  );
}

function Goal({ goal, target, progress, reward, swap }: { goal: DoneGoal; target: number; progress: number; reward: ReactNode; swap: 'now' | 'week' }) {
  const state = useGameStore((s) => s.state);
  const cmd = { type: 'swapGoal', goal: swap } as const;
  return (
    <div className={CARD}>
      <div className="flex items-start justify-between gap-2">
        <span className="leading-tight font-extrabold">{goalTitle(goal)}</span>
        {reward}
      </div>
      {goal.scope !== 'own' && <p className="text-xs font-semibold text-ink-soft">{t(`goal.hint.${goal.kind}`)}</p>}
      {target > 1 && <GoalBar progress={progress} target={target} />}
      <Button onClick={() => runCommand(cmd)} disabled={blockedReason(state, cmd) !== null}>
        {t('goals.swap')}
      </Button>
    </div>
  );
}

function Own({ own }: { own: OwnGoal }) {
  const state = useGameStore((s) => s.state);
  return (
    <div className={CARD}>
      <div className="flex items-center gap-3">
        <Portrait id={ownGoalSpecies(own).id} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="font-extrabold">{ownGoalName(own)}</span>
          <span className="text-xs font-semibold text-ink-soft">{ownGoalStatus(state, own)}</span>
        </div>
        <Premium amount={OWN_GOAL_PREMIUM} />
      </div>
      <Button onClick={() => runCommand({ type: 'setOwnGoal', own: null })}>{t('goals.pickOther')}</Button>
    </div>
  );
}

function OwnChoices() {
  const state = useGameStore((s) => s.state);
  const { species, variants } = ownGoalChoices(state);
  const groups: { title: string; choices: OwnGoal[] }[] = [
    { title: t('goals.species'), choices: species.map(({ id }) => ({ kind: 'species', id })) },
    { title: t('goals.variants'), choices: variants.map(({ id }) => ({ kind: 'variant', id })) },
  ];
  return (
    <>
      <p className="flex items-center justify-between gap-2 text-sm font-semibold text-ink-soft">
        {t('goals.ownHint')}
        <Premium amount={OWN_GOAL_PREMIUM} />
      </p>
      {groups.map(
        ({ title, choices }) =>
          choices.length > 0 && (
            <div key={title} className="flex flex-col gap-1.5">
              <h4 className="text-sm font-extrabold">{title}</h4>
              <div className="grid grid-cols-3 gap-2">
                {choices.map((own) => {
                  const { id, unlockLevel } = ownGoalSpecies(own);
                  const locked = unlockLevel > state.level;
                  return (
                    <Button key={own.id} shape="card" onClick={() => runCommand({ type: 'setOwnGoal', own })}>
                      <span className="flex flex-col items-center gap-1 text-center text-xs">
                        <Portrait id={id} className={`size-14 ${locked ? 'opacity-60 grayscale' : ''}`} />
                        {ownGoalName(own)}
                        {locked && <Locked level={unlockLevel} />}
                      </span>
                    </Button>
                  );
                })}
              </div>
            </div>
          ),
      )}
    </>
  );
}

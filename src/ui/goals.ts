import { openingGoal, ownGoalSpecies, type DoneGoal, type GameState, type OwnGoal } from '../game';
import { defName, formatNumber, t } from '../i18n/t';
import { variantName } from './variantName';

/** The name of a species or a colour variant, as a heading. */
export function ownGoalName(own: OwnGoal): string {
  return own.kind === 'species' ? defName('species', own.id) : variantName(own.id);
}

/** What a goal asks for, in one line. */
export function goalTitle(goal: DoneGoal): string {
  switch (goal.scope) {
    case 'opening':
      return t(`goal.opening.${goal.kind}`);
    case 'own':
      return ownGoalName(goal.own);
    case 'now':
    case 'week':
      return t(`goal.${goal.kind}`, { target: goal.target });
  }
}

/** The goal on the card: the first opening goal that can be done now (openingGoal), then the one for now. Null when today's are all done, or none fits the zoo yet. */
export function currentGoal(state: GameState): { goal: DoneGoal; target: number; progress: number } | null {
  const { now } = state.goals;
  const first = openingGoal(state);
  if (first) return { goal: { scope: 'opening', kind: first }, target: 1, progress: 0 };
  if (!now || now.progress >= now.target) return null;
  return { goal: { scope: 'now', kind: now.kind, target: now.target }, target: now.target, progress: now.progress };
}

/** How the own goal stands: when its species unlocks, what an animal of it costs, or how a variant comes. */
export function ownGoalStatus(state: GameState, own: OwnGoal): string {
  const species = ownGoalSpecies(own);
  if (species.unlockLevel > state.level) return t('build.unlockAt', { level: species.unlockLevel });
  if (own.kind === 'variant') return t('goals.variantHint', { species: defName('species', species.id).toLocaleLowerCase('hu') });
  return t('goals.saving', { coins: formatNumber(Math.min(state.coins, species.cost)), cost: formatNumber(species.cost) });
}

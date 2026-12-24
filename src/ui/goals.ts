import { ownGoalSpecies, type DoneGoal, type GameState, type OwnGoal } from '../game';
import { defName, formatNumber, t, type HuKey } from '../i18n/t';

/** The name of a species or a colour variant, as a heading. */
export function ownGoalName(own: OwnGoal): string {
  if (own.kind === 'species') return defName('species', own.id);
  const name = t(`gene.${own.id}` as HuKey);
  return name.charAt(0).toLocaleUpperCase('hu') + name.slice(1);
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

/** The goal on the card: the first opening goal, then the one for now. Null when today's are all done, or none fits the zoo yet. */
export function currentGoal(state: GameState): { goal: DoneGoal; target: number; progress: number } | null {
  const { opening, now } = state.goals;
  const first = opening[0];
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

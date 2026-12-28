import { FIRST_STEPS, getShop, type FirstStep } from '../data';
import { firstStepHabitat, nextFirstStep, type GameState } from '../game';
import { t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { durationText } from './animalInfo';
import { currentGoal, goalTitle } from './goals';

/** The first shop, the one the shop step asks for. */
export const FIRST_SHOP = 'feedingStation';

/**
 * Every control the next first step can point at. A control asks for itself (usePointed); a route of controls lies one
 * behind the other (the build button, its tab, the card), and each stops asking once the player has passed it.
 */
export type PointId =
  | 'buildMode'
  | 'tab:habitat'
  | 'tab:path'
  | 'tab:shop'
  | 'card:savanna'
  | 'card:dirt'
  | `card:${typeof FIRST_SHOP}`
  | 'stock:grass'
  | 'stock:water'
  | 'sex:m'
  | 'sex:f'
  | 'bubble'
  | 'care:feed'
  | 'care:water'
  | 'animal'
  | 'partner';

/** The controls the next first step points at in `state`. */
export function pointsOf(state: GameState): readonly PointId[] {
  switch (nextFirstStep(state)) {
    case 'habitat':
      return ['buildMode', 'tab:habitat', 'card:savanna'];
    case 'path':
      return ['buildMode', 'tab:path', 'card:dirt'];
    case 'pair': {
      const animals = firstStepHabitat(state)?.animals ?? [];
      return (['m', 'f'] as const).filter((sex) => !animals.some((a) => a.sex === sex)).map((sex) => `sex:${sex}` as const);
    }
    case 'stock':
      return (['grass', 'water'] as const).filter((item) => state.stock[item] === 0).map((item) => `stock:${item}` as const);
    case 'care':
      return ['bubble', 'care:feed', 'care:water'];
    case 'shop':
      return shopLocked(state) ? [] : ['buildMode', 'tab:shop', `card:${FIRST_SHOP}`];
    case 'cub':
      return firstStepHabitat(state) ? ['animal', 'partner'] : [];
    case 'collect':
    case null:
      return [];
  }
}

/** Whether the next first step points at control `id` now. */
export const usePointed = (id: PointId): boolean => useGameStore((s) => s.state.firstSteps !== null && pointsOf(s.state).includes(id));

/** What to do while the first cub is on its way, or null when nothing has to be waited for. */
export function meanwhile(state: GameState): string | null {
  if (nextFirstStep(state) !== 'cub' || !state.objects.some((o) => o.kind === 'habitat' && o.pairing)) return null;
  const goal = currentGoal(state);
  return goal && goalTitle(goal.goal);
}

const shopLocked = (state: GameState): boolean => state.level < getShop(FIRST_SHOP).unlockLevel;

/** What the first steps card shows: the step's number, what to do and how; null when there is no list. */
export function firstStepText(state: GameState, at: number): { step: FirstStep; number: number; title: string; hint: string } | null {
  const step = nextFirstStep(state);
  if (step === null) return null;
  const text = (hint: string) => ({ step, number: FIRST_STEPS.indexOf(step) + 1, title: t(`firstStep.${step}`), hint });
  if (step === 'shop' && shopLocked(state)) return text(t('firstStep.shopLocked', { level: getShop(FIRST_SHOP).unlockLevel }));
  if (step === 'cub') {
    const ends = state.objects.flatMap((o) => (o.kind === 'habitat' && o.pairing ? [o.pairing.endsAt] : []));
    if (ends.length > 0) return text(t('firstStep.cubWait', { time: durationText(Math.min(...ends) - at) }));
  }
  return text(t(`firstStep.${step}Hint`));
}

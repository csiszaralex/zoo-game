import { applyCommand, type GameState, type HabitatObj } from '../game';
import { t } from '../i18n/t';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** An animal's age as display text: "ma érkezett" under an hour, then whole hours, from a day on whole days. */
export function ageText(bornAt: number, at: number): string {
  const age = at - bornAt;
  if (age < HOUR_MS) return t('animalPanel.ageNew');
  if (age < DAY_MS) return t('animalPanel.ageHours', { hours: Math.floor(age / HOUR_MS) });
  return t('animalPanel.ageDays', { days: Math.floor(age / DAY_MS) });
}

/** Whether the habitat has a male and a female now but would not without this animal. */
export function leavesNoPair(h: HabitatObj, animalId: number): boolean {
  const hasPair = (animals: HabitatObj['animals']) => animals.some((a) => a.sex === 'm') && animals.some((a) => a.sex === 'f');
  return hasPair(h.animals) && !hasPair(h.animals.filter((a) => a.id !== animalId));
}

/** The habitats the animal could move to: those where a moveAnimal dry run succeeds, so the rules stay in the command. */
export function moveTargets(state: GameState, fromHabitatId: number, animalId: number): HabitatObj[] {
  return state.objects.filter(
    (o): o is HabitatObj =>
      o.kind === 'habitat' && applyCommand(state, { type: 'moveAnimal', fromHabitatId, animalId, toHabitatId: o.id }, 0).ok,
  );
}

/** The habitat the animal lives in now; undefined once it is gone (sold, or a different state loaded). */
export function animalHome(state: GameState, animalId: number): HabitatObj | undefined {
  return state.objects.find((o): o is HabitatObj => o.kind === 'habitat' && o.animals.some((a) => a.id === animalId));
}

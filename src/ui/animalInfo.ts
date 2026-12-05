import { HOUR_MS, MINUTE_MS } from '../data';
import { applyCommand, isAdult, pairChance, relation, type Animal, type GameState, type HabitatObj, type Relation } from '../game';
import { t } from '../i18n/t';

const DAY_MS = 24 * HOUR_MS;

/** An animal's age as display text: "ma érkezett" under an hour, then whole hours, from a day on whole days; a cub is called one. */
export function ageText(a: Animal, at: number): string {
  const age = at - a.bornAt;
  let text: string;
  if (age < HOUR_MS) text = t('animalPanel.ageNew');
  else if (age < DAY_MS) text = t('animalPanel.ageHours', { hours: Math.floor(age / HOUR_MS) });
  else text = t('animalPanel.ageDays', { days: Math.floor(age / DAY_MS) });
  return isAdult(a, at) ? text : t('animalPanel.cubAge', { age: text });
}

/** A time span left, in whole minutes rounded up: "59 p", "1 ó 1 p". */
export function durationText(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / MINUTE_MS));
  if (minutes < 60) return t('duration.minutes', { minutes });
  return t('duration.hoursMinutes', { hours: Math.floor(minutes / 60), minutes: minutes % 60 });
}

/**
 * The partners `animalId` could start a pairing with now: the habitat's animals of the other sex for which a
 * startPairing dry run succeeds (the rules stay in the command), with the chance of a cub and the family tie.
 */
export function pairCandidates(
  state: GameState,
  habitatId: number,
  animalId: number,
  at: number,
): { animal: Animal; chance: number; relation: Relation | null }[] {
  const h = state.objects.find((o): o is HabitatObj => o.id === habitatId && o.kind === 'habitat');
  const self = h?.animals.find((a) => a.id === animalId);
  if (!h || !self) return [];
  return h.animals
    .filter((other) => other.sex !== self.sex)
    .map((other) => (self.sex === 'm' ? { maleId: self.id, femaleId: other.id, other } : { maleId: other.id, femaleId: self.id, other }))
    .filter(({ maleId, femaleId }) => applyCommand(state, { type: 'startPairing', habitatId, maleId, femaleId }, at).ok)
    .map(({ maleId, femaleId, other }) => ({
      animal: other,
      chance: pairChance(state, maleId, femaleId),
      relation: relation(state, self.id, other.id),
    }));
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

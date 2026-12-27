import { HOUR_MS, MINUTE_MS, liveGenesOf, type CentreSlotKind, type GeneDef, type SpeciesDef } from '../data';
import {
  applyCommand,
  centreOf,
  childrenOf,
  cubVariantChances,
  isAdult,
  pairChance,
  relation,
  steered,
  type Animal,
  type CentreSlot,
  type CommandError,
  type GameState,
  type HabitatObj,
  type Relation,
  variantOf,
} from '../game';
import { t, type HuKey } from '../i18n/t';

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

/** An animal's life so far, oldest first: how it came to the zoo, its first cub, and the colour variant it shows (no date). */
export function lifeStory(state: GameState, a: Animal): { at: number | null; text: string }[] {
  // childrenOf goes by id, so the first is the first born.
  const cub = childrenOf(state, a.id)[0];
  const variant = variantOf(a);
  return [
    { at: a.bornAt, text: t(a.motherId === null ? 'animalPanel.storyArrived' : 'animalPanel.storyBorn') },
    ...(cub ? [{ at: cub.bornAt, text: t('animalPanel.storyFirstCub', { name: cub.name }) }] : []),
    ...(variant ? [{ at: null, text: t('animalPanel.storyVariant', { variant: t(`gene.${variant}` as HuKey) }) }] : []),
  ];
}

/**
 * The species an empty habitat of type `habitatId` offers at `level`: the open ones with those at home there first, and
 * the ones a later level opens, each group in the order given.
 */
export function speciesOffer(all: readonly SpeciesDef[], habitatId: string, level: number): { open: SpeciesDef[]; later: SpeciesDef[] } {
  const unlocked = all.filter((s) => s.unlockLevel <= level);
  const isHome = (s: SpeciesDef) => s.habitat === habitatId;
  return {
    open: [...unlocked.filter(isHome), ...unlocked.filter((s) => !isHome(s))],
    later: all.filter((s) => s.unlockLevel > level),
  };
}

/** A time span left, in whole minutes rounded up, in the short or the "in ... minutes" wording. */
function spanText(ms: number, kind: 'duration' | 'wait'): string {
  const minutes = Math.max(1, Math.ceil(ms / MINUTE_MS));
  if (minutes < 60) return t(`${kind}.minutes`, { minutes });
  return t(`${kind}.hoursMinutes`, { hours: Math.floor(minutes / 60), minutes: minutes % 60 });
}

/** A time span left: "59 p", "1 ó 1 p". */
export function durationText(ms: number): string {
  return spanText(ms, 'duration');
}

/** When something will be ready: "6 perc múlva", "1 óra 1 perc múlva". */
export function whenText(ms: number): string {
  return spanText(ms, 'wait');
}

/**
 * The partners `animalId` could pair with: the habitat's adults of the other sex that are free (not resting, not in a
 * pairing). Each comes with the chance of a cub, the family tie, and the error a startPairing dry run gives now (the
 * rules stay in the command), e.g. notEnoughCoins, so the sheet can show the partner with the reason instead of
 * hiding it.
 */
export function pairCandidates(
  state: GameState,
  habitatId: number,
  animalId: number,
  at: number,
): { animal: Animal; chance: number; relation: Relation | null; error: CommandError | null }[] {
  const h = state.objects.find((o): o is HabitatObj => o.id === habitatId && o.kind === 'habitat');
  const self = h?.animals.find((a) => a.id === animalId);
  if (!h || !self) return [];
  return h.animals
    .filter((other) => other.sex !== self.sex && isAdult(other, at) && other.restUntil <= at)
    .filter((other) => other.id !== h.pairing?.maleId && other.id !== h.pairing?.femaleId)
    .map((other) => {
      const [maleId, femaleId] = self.sex === 'm' ? [self.id, other.id] : [other.id, self.id];
      const result = applyCommand(state, { type: 'startPairing', habitatId, maleId, femaleId }, at);
      return {
        animal: other,
        chance: pairChance(state, maleId, femaleId),
        relation: relation(state, self.id, other.id),
        error: result.ok ? null : result.error,
      };
    });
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

/** What a gene test shows for each gene: the variant shows (visibleVariant's rule), the animal carries one hidden copy, or none. */
export function geneLines(a: Animal, genes: readonly GeneDef[]): { gene: GeneDef; status: 'shows' | 'carrier' | 'clear' }[] {
  return genes.map((gene) => {
    const copies = a.genes[gene.id] ?? 0;
    const shows = gene.dominant ? copies >= 1 : copies === 2;
    return { gene, status: shows ? 'shows' : copies > 0 ? 'carrier' : 'clear' };
  });
}

/** The chance of each colour variant if the two have a cub, `a` surely passing on gene `steer`; none told unless both had a gene test. */
export function variantChances(a: Animal, b: Animal, steer: string | null = null): { gene: GeneDef; chance: number }[] {
  return a.geneTested && b.geneTested ? cubVariantChances(steer === null ? a : steered(a, steer), b, liveGenesOf(a.speciesId)) : [];
}

/** The names of the colour variants a tested animal carries unseen, "ezüstróka, keresztróka"; empty for an untested one. */
export function carriedText(a: Animal): string {
  if (!a.geneTested) return '';
  const carried = geneLines(a, liveGenesOf(a.speciesId)).filter((l) => l.status === 'carrier');
  return carried.map((l) => t(`gene.${l.gene.id}` as HuKey)).join(', ');
}

/** The animal's running centre job of `kind` (nursery or gene test), or null. */
export function centreJobOf(state: GameState, animalId: number, kind: CentreSlotKind): CentreSlot['job'] {
  return centreOf(state)?.slots.find((s) => s.kind === kind && s.job?.animalId === animalId)?.job ?? null;
}

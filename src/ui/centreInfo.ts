import { BREEDING, getSpecies, liveGenesOf, type GeneDef } from '../data';
import { applyCommand, findAnimal, geneTestFee, inCentre, isAdult, nurseryFee, pairChance, pairFee, parkRules, type Animal, type CommandError, type GameState, type HabitatObj } from '../game';
import { variantChances } from './animalInfo';

/** An animal the breeding centre could take now. */
export interface CentreCandidate {
  habitatId: number;
  animal: Animal;
  fee: number;
}

const habitats = (state: GameState): HabitatObj[] => state.objects.filter((o): o is HabitatObj => o.kind === 'habitat');

/** Every animal living in the zoo that is not in the centre. */
const outside = (state: GameState) => habitats(state).flatMap((h) => h.animals.filter((a) => !inCentre(state, a.id)).map((animal) => ({ habitatId: h.id, animal })));

/** The cubs that would grow up sooner in the nursery, the one that gains the most time (`saved`) first. */
export function nurseryCandidates(state: GameState, at: number): (CentreCandidate & { saved: number })[] {
  return outside(state)
    .filter(({ animal }) => !isAdult(animal, at))
    .map((c) => {
      const species = getSpecies(c.animal.speciesId);
      return { ...c, fee: nurseryFee(species), saved: c.animal.adultAt - at - BREEDING.nurseryMs[species.rarity - 1]! };
    })
    .filter((c) => c.saved > 0)
    .sort((a, b) => b.saved - a.saved);
}

/** Whether `a` may carry a variant's gene that a tested parent of it has. */
function mayCarry(state: GameState, a: Animal): boolean {
  return [a.motherId, a.fatherId].some((id) => {
    const parent = id === null ? undefined : findAnimal(state, id)?.animal;
    return !!parent?.geneTested && Object.values(parent.genes).some((copies) => copies > 0);
  });
}

/** The untested animals of species with colour variants: first those a tested parent may have left a gene to, then the youngest. */
export function geneTestCandidates(state: GameState): (CentreCandidate & { mayCarry: boolean })[] {
  const rules = parkRules(state);
  return outside(state)
    .filter(({ animal }) => !animal.geneTested && liveGenesOf(animal.speciesId).length > 0)
    .map((c) => ({ ...c, fee: geneTestFee(getSpecies(c.animal.speciesId), rules), mayCarry: mayCarry(state, c.animal) }))
    .sort((a, b) => Number(b.mayCarry) - Number(a.mayCarry) || b.animal.bornAt - a.animal.bornAt);
}

/** The best pair of a habitat: likeliest to have a cub of a colour variant, else likeliest to have a cub. */
export interface PairOffer {
  habitat: HabitatObj;
  male: Animal;
  female: Animal;
  chance: number;
  variants: { gene: GeneDef; chance: number }[];
  fee: number;
  /** Why the pairing could not start now (no room, too few coins); such an offer stands after the others. */
  error: CommandError | null;
}

const variantSum = (o: Pick<PairOffer, 'variants'>): number => o.variants.reduce((sum, v) => sum + v.chance, 0);
/** Better first: by the chance of a variant, then of a cub. */
const better = (a: Pick<PairOffer, 'variants' | 'chance'>, b: Pick<PairOffer, 'variants' | 'chance'>): number => variantSum(b) - variantSum(a) || b.chance - a.chance;

/** One pair for every habitat where two adults are free and not too closely related. */
export function pairOffers(state: GameState, at: number): PairOffer[] {
  return habitats(state)
    .flatMap((habitat) => {
      if (habitat.pairing) return [];
      const free = habitat.animals.filter((a) => isAdult(a, at) && a.restUntil <= at);
      const pairs = free
        .filter((a) => a.sex === 'm')
        .flatMap((male) => free.filter((a) => a.sex === 'f').map((female) => ({ male, female, chance: pairChance(state, male.id, female.id), variants: variantChances(male, female) })))
        .filter((p) => p.chance > 0);
      const best = pairs.sort(better)[0];
      if (!best) return [];
      const result = applyCommand(state, { type: 'startPairing', habitatId: habitat.id, maleId: best.male.id, femaleId: best.female.id }, at);
      return [{ ...best, habitat, fee: pairFee(getSpecies(best.male.speciesId)), error: result.ok ? null : result.error }];
    })
    .sort((a, b) => Number(a.error !== null) - Number(b.error !== null) || better(a, b));
}

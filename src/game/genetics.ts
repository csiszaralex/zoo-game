import { BASE_RULES, getSpecies, liveGenesOf, type GeneDef, type ParkRules } from '../data';
import { isAdult } from './family';
import { drawRandom } from './random';
import type { Animal, GameState } from './types';

/** A bought animal's genes: one copy of each gene with its carrierChance, none otherwise. Draws from state.rng. */
export function drawBoughtGenes(state: GameState, genes: readonly GeneDef[]): { genes: Animal['genes']; state: GameState } {
  const result: Animal['genes'] = {};
  let next = state;
  for (const gene of genes) {
    const draw = drawRandom(next);
    next = draw.state;
    result[gene.id] = draw.value < gene.carrierChance ? 1 : 0;
  }
  return { genes: result, state: next };
}

/** One copy passed on by a parent holding `copies` of a gene: 2 always, 0 never, 1 with even odds. */
function passOn(state: GameState, copies: number): { copy: 0 | 1; state: GameState } {
  if (copies !== 1) return { copy: copies === 2 ? 1 : 0, state };
  const draw = drawRandom(state);
  return { copy: draw.value < 0.5 ? 1 : 0, state: draw.state };
}

/** A cub's genes: for every gene one copy from each parent (Mendelian). Draws from state.rng. */
export function inheritGenes(
  state: GameState,
  mother: Animal,
  father: Animal,
  genes: readonly GeneDef[],
): { genes: Animal['genes']; state: GameState } {
  const result: Animal['genes'] = {};
  let next = state;
  for (const gene of genes) {
    const fromMother = passOn(next, mother.genes[gene.id] ?? 0);
    const fromFather = passOn(fromMother.state, father.genes[gene.id] ?? 0);
    next = fromFather.state;
    result[gene.id] = (fromMother.copy + fromFather.copy) as 0 | 1 | 2;
  }
  return { genes: result, state: next };
}

/** `a` as a parent that surely passes on gene `geneId`, for inheritGenes and cubVariantChances: a parent with two copies always does. */
export const steered = (a: Animal, geneId: string): Animal => ({ ...a, genes: { ...a.genes, [geneId]: 2 } });

/** The genes a pairing can be steered to pass on from `a`: known to be there in one copy, so passed on only half the time. */
export const steerableGenes = (a: Animal): GeneDef[] => (a.geneTested ? liveGenesOf(a.speciesId).filter((g) => a.genes[g.id] === 1) : []);

/** The colour variant the animal shows (dominant: one copy, recessive: two); of several, the lowest priority. */
export function visibleVariant(a: Animal, genes: readonly GeneDef[]): GeneDef | null {
  const shown = genes.filter((g) => {
    const copies = a.genes[g.id] ?? 0;
    return g.dominant ? copies >= 1 : copies === 2;
  });
  return shown.reduce<GeneDef | null>((best, g) => (best === null || g.priority < best.priority ? g : best), null);
}

/** The colour variant an animal shows, by gene id; null for the usual colour. */
export const variantOf = (a: Animal): string | null => visibleVariant(a, liveGenesOf(a.speciesId))?.id ?? null;

/**
 * The chance of each variant `genes` can give a cub of these parents (inheritGenes, visibleVariant), the possible ones
 * only. Of several a cub could show, the one with the lowest priority is seen.
 */
export function cubVariantChances(mother: Animal, father: Animal, genes: readonly GeneDef[]): { gene: GeneDef; chance: number }[] {
  let earlierHidden = 1;
  return [...genes]
    .sort((a, b) => a.priority - b.priority)
    .flatMap((gene) => {
      const fromMother = (mother.genes[gene.id] ?? 0) / 2;
      const fromFather = (father.genes[gene.id] ?? 0) / 2;
      const shows = gene.dominant ? 1 - (1 - fromMother) * (1 - fromFather) : fromMother * fromFather;
      const chance = earlierHidden * shows;
      earlierHidden *= 1 - shows;
      return chance > 0 ? [{ gene, chance }] : [];
    });
}

/** Visitors an animal draws at `at`: its species' attractiveness, more while a cub and more when it shows a variant, by the park's rules. */
export function animalAttractiveness(a: Animal, at: number, genes: readonly GeneDef[], rules: ParkRules = BASE_RULES): number {
  let value = getSpecies(a.speciesId).attractiveness;
  if (!isAdult(a, at)) value *= rules.cubRate;
  if (visibleVariant(a, genes)) value *= rules.variantRate;
  return value;
}

/** Coins for selling the animal: the species' resale, whatever its colours, or breeding variants to sell would make money. */
export const animalResale = (a: Pick<Animal, 'speciesId'>): number => getSpecies(a.speciesId).resale;

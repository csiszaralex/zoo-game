import { BREEDING, getSpecies, type GeneDef } from '../data';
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

/** The colour variant the animal shows (dominant: one copy, recessive: two); of several, the lowest priority. */
export function visibleVariant(a: Animal, genes: readonly GeneDef[]): GeneDef | null {
  const shown = genes.filter((g) => {
    const copies = a.genes[g.id] ?? 0;
    return g.dominant ? copies >= 1 : copies === 2;
  });
  return shown.reduce<GeneDef | null>((best, g) => (best === null || g.priority < best.priority ? g : best), null);
}

/** Visitors an animal draws at `at`: its species' attractiveness, more while a cub and more when it shows a variant. */
export function animalAttractiveness(a: Animal, at: number, genes: readonly GeneDef[]): number {
  let value = getSpecies(a.speciesId).attractiveness;
  if (!isAdult(a, at)) value *= BREEDING.cubAttractivenessRate;
  if (visibleVariant(a, genes)) value *= BREEDING.variantAttractivenessRate;
  return value;
}

/** Coins for selling the animal: the species' resale, more when it shows a variant. */
export function animalResale(a: Animal, genes: readonly GeneDef[]): number {
  const resale = getSpecies(a.speciesId).resale;
  return visibleVariant(a, genes) ? resale * BREEDING.variantResaleRate : resale;
}

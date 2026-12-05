import type { GeneDef } from '../data';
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

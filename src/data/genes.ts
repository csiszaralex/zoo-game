import { BREEDING } from './balance';
import type { GeneDef } from './types';

/** The spec's colour variants (table "A meglévő fajok alfajai és színváltozatai"), in its order within a species (priority). */
const VARIANTS: ReadonlyArray<{ speciesId: string; ids: readonly string[]; dominant?: readonly string[] }> = [
  { speciesId: 'zebra', ids: ['goldenZebra'] },
  { speciesId: 'donkey', ids: ['whiteDonkey'] },
  { speciesId: 'alpaca', ids: ['blackAlpaca', 'brownAlpaca', 'whiteAlpaca'] },
  { speciesId: 'deer', ids: ['whiteDeer'] },
  { speciesId: 'fox', ids: ['silverFox', 'crossFox'] },
  { speciesId: 'wolf', ids: ['blackWolf'], dominant: ['blackWolf'] },
  { speciesId: 'raccoon', ids: ['albinoRaccoon'] },
  { speciesId: 'crocodile', ids: ['albinoCrocodile'] },
  { speciesId: 'camel', ids: ['whiteCamel'] },
  { speciesId: 'reindeer', ids: ['whiteReindeer'] },
  { speciesId: 'cheetah', ids: ['kingCheetah'] },
  { speciesId: 'bison', ids: ['whiteBison'] },
  { speciesId: 'leopard', ids: ['blackPanther'] },
  { speciesId: 'tiger', ids: ['whiteTiger', 'goldenTiger'] },
  { speciesId: 'giraffe', ids: ['whiteGiraffe'] },
  { speciesId: 'panda', ids: ['brownPanda'] },
  { speciesId: 'lion', ids: ['whiteLion'] },
];

/** Variant textures finished so far (docs/art/animal-models.md); a gene outside this set is not in play. */
const TEXTURES_READY: ReadonlySet<string> = new Set([
  'goldenZebra', 'whiteDonkey', 'blackAlpaca', 'brownAlpaca', 'whiteAlpaca', 'whiteDeer', 'silverFox', 'crossFox', 'blackWolf', 'albinoRaccoon', 'albinoCrocodile', 'whiteCamel', 'whiteReindeer', 'kingCheetah', 'whiteBison', 'blackPanther', 'whiteTiger', 'goldenTiger', 'whiteGiraffe', 'brownPanda', 'whiteLion',
]);

export const ALL_GENES: readonly GeneDef[] = VARIANTS.flatMap(({ speciesId, ids, dominant = [] }) =>
  ids.map((id, priority) => ({
    id,
    speciesId,
    dominant: dominant.includes(id),
    carrierChance: BREEDING.carrierChance,
    priority,
    textureReady: TEXTURES_READY.has(id),
  })),
);

const byId = new Map(ALL_GENES.map((g) => [g.id, g]));

export function getGene(id: string): GeneDef {
  const gene = byId.get(id);
  if (!gene) throw new Error(`Unknown gene id: ${id}`);
  return gene;
}

/** The species' genes that are in play (texture ready). */
export function liveGenesOf(speciesId: string): GeneDef[] {
  return ALL_GENES.filter((g) => g.speciesId === speciesId && g.textureReady);
}

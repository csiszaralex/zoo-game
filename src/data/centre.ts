import { resaleOf } from './balance';
import { liveGenesOf } from './genes';
import { SPECIES_WITH_MODEL } from './models';
import type { CentreDef, CentreSlotKind } from './types';

/** The breeding centre (spec "Tenyészközpont"): one per zoo, built like a shop. */
export const BREEDING_CENTRE: CentreDef = { id: 'breedingCentre', unlockLevel: 13, cost: 6000, resale: resaleOf(6000), size: 2 };

/**
 * The first level where a gene test can be of use: a species with a colour gene in play (liveGenesOf) can be bought.
 * Today that is the tiger (the white tiger); it moves earlier on its own as more variant textures are finished.
 */
const GENE_TEST_LEVEL = Math.max(
  BREEDING_CENTRE.unlockLevel,
  ...SPECIES_WITH_MODEL.filter((s) => liveGenesOf(s.id).length > 0).map((s) => s.unlockLevel),
);

/**
 * The centre's places in the order they are bought (by unlock level). The first comes with the building (cost 0);
 * each later one is bought on the centre's panel from its unlock level. The nursery places fill levels that would
 * otherwise unlock nothing; the gene test place opens with the first species whose genes it can show.
 */
export const CENTRE_SLOTS: readonly { kind: CentreSlotKind; unlockLevel: number; cost: number }[] = [
  { kind: 'nursery' as const, unlockLevel: 13, cost: 0 },
  { kind: 'nursery' as const, unlockLevel: 14, cost: 2000 },
  { kind: 'nursery' as const, unlockLevel: 21, cost: 15000 },
  { kind: 'nursery' as const, unlockLevel: 24, cost: 25000 },
  { kind: 'nursery' as const, unlockLevel: 28, cost: 40000 },
  { kind: 'geneTest' as const, unlockLevel: GENE_TEST_LEVEL, cost: 30000 },
].sort((a, b) => a.unlockLevel - b.unlockLevel);

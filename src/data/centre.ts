import { resaleOf } from './balance';
import { liveGenesOf } from './genes';
import { SPECIES_WITH_MODEL } from './models';
import type { CentreDef, CentreSlotKind } from './types';

/** The breeding centre (spec "Tenyészközpont"): one per zoo, built like a shop. */
export const BREEDING_CENTRE: CentreDef = { id: 'breedingCentre', unlockLevel: 13, cost: 6000, resale: resaleOf(6000), size: 2 };

/**
 * The first level where a gene test can be of use: the earliest species with a colour gene in play (liveGenesOf) can
 * be bought, and the centre is built. Today the zebra (level 1), so the centre's level.
 */
const GENE_TEST_LEVEL = Math.max(
  BREEDING_CENTRE.unlockLevel,
  Math.min(...SPECIES_WITH_MODEL.filter((s) => liveGenesOf(s.id).length > 0).map((s) => s.unlockLevel)),
);

/**
 * The centre's places by unlock level. The first comes with the building (cost 0); each later one is bought on the
 * centre's panel from its unlock level, in this order within its kind (nextCentreSlot): the kinds do not wait for
 * each other. The nursery places fill levels that would otherwise unlock nothing; the gene test place opens with the
 * first species whose genes it can show.
 */
export const CENTRE_SLOTS: readonly { kind: CentreSlotKind; unlockLevel: number; cost: number }[] = [
  { kind: 'nursery' as const, unlockLevel: 13, cost: 0 },
  { kind: 'nursery' as const, unlockLevel: 14, cost: 2000 },
  { kind: 'nursery' as const, unlockLevel: 21, cost: 15000 },
  { kind: 'nursery' as const, unlockLevel: 24, cost: 25000 },
  { kind: 'nursery' as const, unlockLevel: 28, cost: 40000 },
  { kind: 'geneTest' as const, unlockLevel: GENE_TEST_LEVEL, cost: 30000 },
].sort((a, b) => a.unlockLevel - b.unlockLevel);

/** The kinds of place, in the order the centre panel offers them (that of their first place in CENTRE_SLOTS). */
export const CENTRE_SLOT_KINDS: readonly CentreSlotKind[] = [...new Set(CENTRE_SLOTS.map((s) => s.kind))];

/**
 * The next place of `kind` the centre can buy (CENTRE_SLOTS order within the kind), or undefined once it has them
 * all. A centre that owns n places of a kind owns the first n of that kind.
 */
export function nextCentreSlot(
  owned: readonly { kind: CentreSlotKind }[],
  kind: CentreSlotKind,
): { kind: CentreSlotKind; unlockLevel: number; cost: number } | undefined {
  return CENTRE_SLOTS.filter((s) => s.kind === kind)[owned.filter((s) => s.kind === kind).length];
}

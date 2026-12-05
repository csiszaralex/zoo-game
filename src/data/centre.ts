import { resaleOf } from './balance';
import type { CentreDef, CentreSlotKind } from './types';

/** The breeding centre (spec "Tenyészközpont"): one per zoo, built like a shop. */
export const BREEDING_CENTRE: CentreDef = { id: 'breedingCentre', unlockLevel: 13, cost: 6000, resale: resaleOf(6000), size: 2 };

/**
 * The centre's places in the order they are bought. The first comes with the building (cost 0); each later one is
 * bought on the centre's panel from its unlock level. Their levels fill levels that would otherwise unlock nothing.
 */
export const CENTRE_SLOTS: readonly { kind: CentreSlotKind; unlockLevel: number; cost: number }[] = [
  { kind: 'nursery', unlockLevel: 13, cost: 0 },
  { kind: 'geneTest', unlockLevel: 14, cost: 2000 },
  { kind: 'nursery', unlockLevel: 21, cost: 15000 },
  { kind: 'geneTest', unlockLevel: 24, cost: 25000 },
  { kind: 'nursery', unlockLevel: 28, cost: 40000 },
];

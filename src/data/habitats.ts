import { resaleOf } from './balance';
import type { HabitatDef } from './types';

/**
 * Each habitat type unlocks no later than the species that suggest it (SpeciesDef.habitat, src/data/species.ts). Their
 * attractiveness lies close together, so that with HOME_BONUS a species' own type is its best one when it unlocks. */
const TABLE: ReadonlyArray<Omit<HabitatDef, 'resale'>> = [
  { id: 'meadow', unlockLevel: 1, cost: 100, attractiveness: 10, size: 2, groundColor: '#7cb342' },
  { id: 'savanna', unlockLevel: 1, cost: 100, attractiveness: 10, size: 2, groundColor: '#c8b560' },
  { id: 'rocky', unlockLevel: 3, cost: 800, attractiveness: 12, size: 2, groundColor: '#a1998c' },
  { id: 'forest', unlockLevel: 4, cost: 2000, attractiveness: 14, size: 2, groundColor: '#3e7a3a' },
  { id: 'swamp', unlockLevel: 10, cost: 5000, attractiveness: 16, size: 2, groundColor: '#6b6b3a' },
  { id: 'desert', unlockLevel: 11, cost: 7000, attractiveness: 18, size: 2, groundColor: '#e3c88a' },
  { id: 'jungle', unlockLevel: 16, cost: 15000, attractiveness: 20, size: 2, groundColor: '#2e5e2b' },
  { id: 'arctic', unlockLevel: 18, cost: 20000, attractiveness: 22, size: 2, groundColor: '#e6eef2' },
];

export const ALL_HABITATS: readonly HabitatDef[] = TABLE.map((h) => ({ ...h, resale: resaleOf(h.cost) }));

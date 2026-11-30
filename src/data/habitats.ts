import { resaleOf } from './balance';
import type { HabitatDef } from './types';

const TABLE: ReadonlyArray<Omit<HabitatDef, 'resale'>> = [
  { id: 'meadow', unlockLevel: 1, cost: 100, attractiveness: 10, size: 2, groundColor: '#7cb342' },
  { id: 'forest', unlockLevel: 3, cost: 800, attractiveness: 20, size: 2, groundColor: '#3e7a3a' },
  { id: 'rocky', unlockLevel: 6, cost: 2000, attractiveness: 25, size: 2, groundColor: '#a1998c' },
];

export const ALL_HABITATS: readonly HabitatDef[] = TABLE.map((h) => ({ ...h, resale: resaleOf(h.cost) }));

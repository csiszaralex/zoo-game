import { resaleOf } from './balance';
import type { DecorationDef } from './types';

const TABLE: ReadonlyArray<Omit<DecorationDef, 'resale'>> = [
  { id: 'rock', unlockLevel: 1, cost: 20, attractiveness: 1, size: 1, pathOnly: false },
  { id: 'bush', unlockLevel: 1, cost: 40, attractiveness: 2, size: 1, pathOnly: false },
  { id: 'tree', unlockLevel: 2, cost: 80, attractiveness: 4, size: 1, pathOnly: false },
  { id: 'bench', unlockLevel: 3, cost: 150, attractiveness: 7, size: 1, pathOnly: true },
];

export const ALL_DECORATIONS: readonly DecorationDef[] = TABLE.map((d) => ({ ...d, resale: resaleOf(d.cost) }));

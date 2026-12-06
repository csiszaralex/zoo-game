import { resaleOf } from './balance';
import type { DecorationDef } from './types';

/** The decoration id of the bin, the street furniture that catches trash. */
export const BIN_ID = 'bin';

const TABLE: ReadonlyArray<Omit<DecorationDef, 'resale'>> = [
  { id: 'rock', unlockLevel: 1, cost: 20, attractiveness: 1, size: 1, pathOnly: false },
  { id: 'bush', unlockLevel: 1, cost: 40, attractiveness: 2, size: 1, pathOnly: false },
  { id: 'flowerBed', unlockLevel: 2, cost: 60, attractiveness: 3, size: 1, pathOnly: false },
  { id: 'tree', unlockLevel: 2, cost: 80, attractiveness: 4, size: 1, pathOnly: false },
  // A bin adds no attractiveness: it keeps the trash off the ground around it (BIN_RADIUS, BIN_CAPACITY).
  { id: BIN_ID, unlockLevel: 3, cost: 30, attractiveness: 0, size: 1, pathOnly: true },
  { id: 'bench', unlockLevel: 3, cost: 150, attractiveness: 7, size: 1, pathOnly: true },
  { id: 'lantern', unlockLevel: 4, cost: 100, attractiveness: 5, size: 1, pathOnly: true },
  { id: 'fountain', unlockLevel: 6, cost: 400, attractiveness: 20, size: 1, pathOnly: false },
  { id: 'treeGroup', unlockLevel: 8, cost: 500, attractiveness: 25, size: 2, pathOnly: false },
  { id: 'statue', unlockLevel: 11, cost: 900, attractiveness: 45, size: 2, pathOnly: false },
  { id: 'pond', unlockLevel: 18, cost: 2500, attractiveness: 120, size: 3, pathOnly: false },
];

export const ALL_DECORATIONS: readonly DecorationDef[] = TABLE.map((d) => ({ ...d, resale: resaleOf(d.cost) }));

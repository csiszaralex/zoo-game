import { resaleOf } from './balance';
import type { PathDef } from './types';

/** Spec "Úttípusok": +3% attractiveness per neighbouring tile, half the trash. */
const BONUS = 0.03;
const HALF_TRASH = 0.5;

const TABLE: ReadonlyArray<Omit<PathDef, 'resale'>> = [
  { id: 'dirt', unlockLevel: 1, cost: 5, neighbourBonus: 0, trashFactor: 1 },
  { id: 'gravel', unlockLevel: 5, cost: 15, neighbourBonus: 0, trashFactor: HALF_TRASH },
  { id: 'stone', unlockLevel: 8, cost: 25, neighbourBonus: BONUS, trashFactor: 1 },
  { id: 'fancy', unlockLevel: 14, cost: 80, neighbourBonus: BONUS, trashFactor: HALF_TRASH },
];

export const ALL_PATHS: readonly PathDef[] = TABLE.map((p) => ({ ...p, resale: resaleOf(p.cost) }));

import { resaleOf } from './balance';
import type { DecorationDef, DecorTheme } from './types';

/** The decoration id of the bin, the street furniture that catches trash. */
export const BIN_ID = 'bin';

/** The themes the decoration tab groups by, in its order; the holidays have their own groups there, and street furniture stands on the path tab. */
export const DECOR_THEMES = ['garden', 'forest', 'savanna', 'camp', 'winter', 'sights'] as const satisfies readonly DecorTheme[];

const TABLE: ReadonlyArray<Omit<DecorationDef, 'resale'>> = [
  { id: 'rock', theme: 'forest', unlockLevel: 1, cost: 20, attractiveness: 1, size: 1, pathOnly: false },
  { id: 'bush', theme: 'garden', unlockLevel: 1, cost: 40, attractiveness: 2, size: 1, pathOnly: false },
  { id: 'flowerBed', theme: 'garden', unlockLevel: 2, cost: 60, attractiveness: 3, size: 1, pathOnly: false },
  { id: 'tree', theme: 'forest', unlockLevel: 2, cost: 80, attractiveness: 4, size: 1, pathOnly: false },
  // A bin adds no attractiveness: it keeps the trash off the ground around it (BIN_RADIUS, BIN_CAPACITY).
  { id: BIN_ID, theme: 'street', unlockLevel: 3, cost: 30, attractiveness: 0, size: 1, pathOnly: true },
  { id: 'bench', theme: 'street', unlockLevel: 3, cost: 150, attractiveness: 7, size: 1, pathOnly: true },
  { id: 'lantern', theme: 'street', unlockLevel: 4, cost: 100, attractiveness: 5, size: 1, pathOnly: true },
  { id: 'fountain', theme: 'sights', unlockLevel: 6, cost: 400, attractiveness: 20, size: 1, pathOnly: false },
  { id: 'treeGroup', theme: 'forest', unlockLevel: 8, cost: 500, attractiveness: 25, size: 2, pathOnly: false },
  { id: 'statue', theme: 'sights', unlockLevel: 11, cost: 900, attractiveness: 45, size: 2, pathOnly: false },
  { id: 'pond', theme: 'sights', unlockLevel: 18, cost: 2500, attractiveness: 120, size: 3, pathOnly: false },
  // Every one from here on costs 20 coins per point and gives at most the fountain's 20 points per tile: a new
  // decoration is a new look, never a better deal. They fill the levels that open nothing else.
  { id: 'hedge', theme: 'garden', unlockLevel: 12, cost: 80, attractiveness: 4, size: 1, pathOnly: false },
  { id: 'purpleFlowers', theme: 'garden', unlockLevel: 15, cost: 120, attractiveness: 6, size: 1, pathOnly: false },
  { id: 'mushroomRing', theme: 'forest', unlockLevel: 20, cost: 100, attractiveness: 5, size: 1, pathOnly: false },
  { id: 'stump', theme: 'forest', unlockLevel: 22, cost: 80, attractiveness: 4, size: 1, pathOnly: false },
  { id: 'pottedPlant', theme: 'garden', unlockLevel: 26, cost: 140, attractiveness: 7, size: 1, pathOnly: false },
  { id: 'logPile', theme: 'forest', unlockLevel: 30, cost: 120, attractiveness: 6, size: 1, pathOnly: false },
  { id: 'hedgeGate', theme: 'garden', unlockLevel: 35, cost: 200, attractiveness: 10, size: 1, pathOnly: false },
  { id: 'tent', theme: 'camp', unlockLevel: 36, cost: 1000, attractiveness: 50, size: 2, pathOnly: false },
  { id: 'campfire', theme: 'camp', unlockLevel: 38, cost: 240, attractiveness: 12, size: 1, pathOnly: false },
  { id: 'yellowFlowers', theme: 'garden', unlockLevel: 39, cost: 160, attractiveness: 8, size: 1, pathOnly: false },
  { id: 'palm', theme: 'savanna', unlockLevel: 41, cost: 240, attractiveness: 12, size: 1, pathOnly: false },
  { id: 'cactusGarden', theme: 'savanna', unlockLevel: 42, cost: 1100, attractiveness: 55, size: 2, pathOnly: false },
  { id: 'pumpkinPatch', theme: 'garden', unlockLevel: 44, cost: 1100, attractiveness: 55, size: 2, pathOnly: false },
  { id: 'sandstone', theme: 'savanna', unlockLevel: 45, cost: 1200, attractiveness: 60, size: 2, pathOnly: false },
  { id: 'pine', theme: 'forest', unlockLevel: 47, cost: 240, attractiveness: 12, size: 1, pathOnly: false },
  { id: 'autumnTree', theme: 'forest', unlockLevel: 48, cost: 280, attractiveness: 14, size: 1, pathOnly: false },
  { id: 'windmill', theme: 'sights', unlockLevel: 50, cost: 3200, attractiveness: 160, size: 3, pathOnly: false },
  { id: 'canoes', theme: 'camp', unlockLevel: 51, cost: 1200, attractiveness: 60, size: 2, pathOnly: false },
  { id: 'obelisk', theme: 'sights', unlockLevel: 53, cost: 1400, attractiveness: 70, size: 2, pathOnly: false },
  { id: 'snowyPine', theme: 'winter', unlockLevel: 54, cost: 300, attractiveness: 15, size: 1, pathOnly: false },
  { id: 'palmGrove', theme: 'savanna', unlockLevel: 56, cost: 1500, attractiveness: 75, size: 2, pathOnly: false },
  { id: 'snowyGrove', theme: 'winter', unlockLevel: 57, cost: 1500, attractiveness: 75, size: 2, pathOnly: false },
  { id: 'ruins', theme: 'sights', unlockLevel: 59, cost: 3400, attractiveness: 170, size: 3, pathOnly: false },
  { id: 'watermill', theme: 'sights', unlockLevel: 60, cost: 3600, attractiveness: 180, size: 3, pathOnly: false },
  // The holidays' own, for every level: 20 coins per point like the others, so nobody loses by missing one.
  { id: 'heartGate', theme: 'holiday', holiday: 'valentine', unlockLevel: 1, cost: 240, attractiveness: 12, size: 1, pathOnly: false },
  { id: 'roseBed', theme: 'holiday', holiday: 'valentine', unlockLevel: 1, cost: 160, attractiveness: 8, size: 1, pathOnly: false },
  { id: 'eggNest', theme: 'holiday', holiday: 'easter', unlockLevel: 1, cost: 160, attractiveness: 8, size: 1, pathOnly: false },
  { id: 'eggTree', theme: 'holiday', holiday: 'easter', unlockLevel: 1, cost: 240, attractiveness: 12, size: 1, pathOnly: false },
  { id: 'jackOLantern', theme: 'holiday', holiday: 'halloween', unlockLevel: 1, cost: 160, attractiveness: 8, size: 1, pathOnly: false },
  { id: 'ghostTree', theme: 'holiday', holiday: 'halloween', unlockLevel: 1, cost: 240, attractiveness: 12, size: 1, pathOnly: false },
  { id: 'christmasTree', theme: 'holiday', holiday: 'christmas', unlockLevel: 1, cost: 1200, attractiveness: 60, size: 2, pathOnly: false },
  { id: 'snowman', theme: 'holiday', holiday: 'christmas', unlockLevel: 1, cost: 160, attractiveness: 8, size: 1, pathOnly: false },
];

export const ALL_DECORATIONS: readonly DecorationDef[] = TABLE.map((d) => ({ ...d, resale: resaleOf(d.cost) }));

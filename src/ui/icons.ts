import type { CareType, Sex, StockItem } from '../data';
import type { Placement } from '../render/Scene';

/**
 * Every icon of the UI; each name is a file `public/icons/<name>.svg` (icons.test.ts checks it). The stock
 * icons are named by their StockItem id and the care icons `care-<CareType>`, so data maps onto them directly
 * and careIcon / stockIcon stop type-checking when a care type or stock item has no icon.
 */
export const ICON_NAMES = [
  'centre',
  'coin',
  'premium',
  'xp',
  'grass',
  'meat',
  'grain',
  'fish',
  'fruit',
  'water',
  'care-feed',
  'care-water',
  'care-groom',
  'care-cuddle',
  'build',
  'demolish',
  'move',
  'stock',
  'settings',
  'close',
  'lock',
  'paw',
  'habitat',
  'path',
  'feeding-station',
  'toy',
  'fries',
  'drink',
  'rock',
  'bush',
  'tree',
  'bench',
  'flower-bed',
  'lantern',
  'fountain',
  'male',
  'female',
] as const;

export type IconName = (typeof ICON_NAMES)[number];

/** Public URL of an icon. */
export function iconUrl(name: IconName): string {
  return `/icons/${name}.svg`;
}

/** Side of a species portrait in pixels: a square WebP on white (tools/models/import.ts writes them, Portrait shows them). */
export const PORTRAIT_PX = 256;

/** Public URL of a species portrait (PORTRAIT_PX square). */
export function portraitUrl(speciesId: string): string {
  return `/portraits/${speciesId}.webp`;
}

/** Icon of a care type; also used by its meter. */
export function careIcon(care: CareType): IconName {
  return `care-${care}`;
}

/** Icon of a stock item: the icon of the same name. */
export function stockIcon(item: StockItem): IconName {
  return item;
}

/** Icon of an animal's sex. */
export function sexIcon(sex: Sex): IconName {
  return sex === 'm' ? 'male' : 'female';
}

/** Icon of each build-menu tab; the habitat and path icons also stand for those items and the habitat panel. */
export const KIND_ICON = {
  habitat: 'habitat',
  animal: 'paw',
  shop: 'feeding-station',
  decor: 'tree',
  path: 'path',
  centre: 'centre',
  storage: 'stock',
} as const satisfies Record<Placement['kind'] | 'animal', IconName>;

/** Icon of a catalog definition: a shop or decoration its own (DEF_ICONS), a habitat its tab's. */
export function defIcon(kind: 'habitat' | 'shop' | 'decor' | 'centre' | 'centreSlot' | 'storage', defId: string): IconName {
  if (kind === 'habitat') return KIND_ICON.habitat;
  if (kind === 'centre' || kind === 'centreSlot') return KIND_ICON.centre;
  return DEF_ICONS[kind][defId] ?? 'build';
}

/** Icon of what is being placed: a path its tab's, anything else its definition's (defIcon). */
export function placementIcon(p: Placement): IconName {
  return p.kind === 'path' ? KIND_ICON.path : defIcon(p.kind, p.defId);
}

/** Build-menu icon of each shop and decoration, by def id (icons.test.ts checks every id is here). */
export const DEF_ICONS: Readonly<Record<'shop' | 'decor' | 'storage', Readonly<Record<string, IconName>>>> = {
  shop: { feedingStation: 'feeding-station', toyBooth: 'toy', friesBooth: 'fries', drinkStand: 'drink' },
  storage: { waterTower: 'water', foodStore: 'stock' },
  decor: { rock: 'rock', bush: 'bush', tree: 'tree', bench: 'bench', flowerBed: 'flower-bed', lantern: 'lantern', fountain: 'fountain' },
};

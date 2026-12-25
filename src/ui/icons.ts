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
  'bin',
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
  'restaurant',
  'gift',
  'popcorn',
  'cafe',
  'ice-cream',
  'bakery',
  'balloon',
  'pizza',
  'cotton-candy',
  'teddy',
  'camera',
  'book',
  'hot-dog',
  'safari',
  'coffee',
  'sundae',
  'statue',
  'pond',
  'heart',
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

/** Public URL of the portrait of a species or a colour variant (its gene id, tools/models/portraits.ts), PORTRAIT_PX square. */
export function portraitUrl(id: string): string {
  return `/portraits/${id}.webp`;
}

/** Public URL of a species' flat shape (tools/models/portraits.ts), PORTRAIT_PX square. */
export function silhouetteUrl(speciesId: string): string {
  return `/silhouettes/${speciesId}.webp`;
}

/** Public URL of the picture of a species' golden statue (tools/models/portraits.ts), PORTRAIT_PX square on white. */
export function trophyUrl(speciesId: string): string {
  return `/trophies/${speciesId}.webp`;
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
  trophy: 'statue',
} as const satisfies Record<Placement['kind'] | 'animal', IconName>;

/** Icon of a catalog definition: a shop or decoration its own (DEF_ICONS), a habitat or path type its tab's. */
export function defIcon(kind: 'habitat' | 'shop' | 'decor' | 'centre' | 'centreSlot' | 'storage' | 'path' | 'trophy', defId: string): IconName {
  if (kind === 'habitat' || kind === 'path' || kind === 'trophy') return KIND_ICON[kind];
  if (kind === 'centre' || kind === 'centreSlot') return KIND_ICON.centre;
  return DEF_ICONS[kind][defId] ?? 'build';
}

/** Icon of what is being placed: its definition's (defIcon). */
export function placementIcon(p: Placement): IconName {
  return defIcon(p.kind, p.defId);
}

/** Build-menu icon of each shop and decoration, by def id (icons.test.ts checks every id is here). */
export const DEF_ICONS: Readonly<Record<'shop' | 'decor' | 'storage', Readonly<Record<string, IconName>>>> = {
  shop: {
    feedingStation: 'feeding-station',
    toyBooth: 'toy',
    friesBooth: 'fries',
    drinkStand: 'drink',
    restaurant: 'restaurant',
    giftShop: 'gift',
    popcornStand: 'popcorn',
    cafe: 'cafe',
    iceCreamCart: 'ice-cream',
    bakery: 'bakery',
    balloonStand: 'balloon',
    pizzeria: 'pizza',
    cottonCandy: 'cotton-candy',
    toyStore: 'teddy',
    photoBooth: 'camera',
    bookshop: 'book',
    hotDogStand: 'hot-dog',
    safariShop: 'safari',
    coffeeKiosk: 'coffee',
    iceCreamParlour: 'sundae',
  },
  storage: { waterTower: 'water', foodStore: 'stock' },
  decor: { rock: 'rock', bush: 'bush', tree: 'tree', bench: 'bench', bin: 'bin', flowerBed: 'flower-bed', lantern: 'lantern', fountain: 'fountain', treeGroup: 'tree', statue: 'statue', pond: 'pond' },
};

import { assetUrl } from '../assetUrl';
import type { AreaId, CareType, Sex, StockItem } from '../data';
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
  'tree',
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
  'heart',
  'male',
  'female',
  'jeep',
  'tyre',
  'arrow',
  'leaf',
  'help',
  'trait',
  'moon',
  'star',
] as const;

export type IconName = (typeof ICON_NAMES)[number];

/** Public URL of an icon. */
export function iconUrl(name: IconName): string {
  return assetUrl(`/icons/${name}.svg`);
}

/** Side of a species portrait in pixels: a square WebP on white (tools/models/import.ts writes them, Portrait shows them). */
export const PORTRAIT_PX = 256;

/** Public URL of the portrait of a species or a colour variant (its gene id, tools/models/portraits.ts), PORTRAIT_PX square. */
export function portraitUrl(id: string): string {
  return assetUrl(`/portraits/${id}.webp`);
}

/** Public URL of a species' flat shape (tools/models/portraits.ts), PORTRAIT_PX square. */
export function silhouetteUrl(speciesId: string): string {
  return assetUrl(`/silhouettes/${speciesId}.webp`);
}

/** Public URL of the picture of a species' golden statue (tools/models/portraits.ts), PORTRAIT_PX square on white. */
export function trophyUrl(speciesId: string): string {
  return assetUrl(`/trophies/${speciesId}.webp`);
}

/** Public URL of the picture of a decoration (tools/models/portraits.ts), PORTRAIT_PX square on a transparent background. */
export function decorUrl(id: string): string {
  return assetUrl(`/decor/${id}.webp`);
}

/** Public URL of the picture of a piece of habitat equipment (tools/models/portraits.ts), like decorUrl's. */
export function equipmentUrl(kind: string): string {
  return assetUrl(`/equipment/${kind}.webp`);
}

/** The decoration whose picture (decorUrl) stands for each area to buy. */
export const AREA_PICTURE: Readonly<Record<AreaId, string>> = { brook: 'pond', oldForest: 'treeGroup', hilltop: 'rock' };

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
  birthday: 'gift',
} as const satisfies Record<Placement['kind'] | 'animal', IconName>;

/** Icon of a catalog definition: a shop its own (DEF_ICONS), a habitat or path type its tab's; a decoration has a picture (DefPicture). */
export function defIcon(kind: 'feature' | 'habitat' | 'shop' | 'centre' | 'centreSlot' | 'storage' | 'path' | 'trophy' | 'birthday', defId: string): IconName {
  if (kind === 'feature') return defId === 'trait' ? 'trait' : 'jeep';
  if (kind === 'habitat' || kind === 'path' || kind === 'trophy' || kind === 'birthday') return KIND_ICON[kind];
  if (kind === 'centre' || kind === 'centreSlot') return KIND_ICON.centre;
  return DEF_ICONS[kind][defId] ?? 'build';
}

/** Icon of each shop and storage building, by def id (icons.test.ts checks every id is here). */
export const DEF_ICONS: Readonly<Record<'shop' | 'storage', Readonly<Record<string, IconName>>>> = {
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
};

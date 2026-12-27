import { getDecoration } from '../data';
import { footprint, type PlacedObject, type QuarterTurn } from '../game';
import type { PropPlacement } from './PropInstances';
import { propDef } from './props';
import { mainBuildingAt } from './mainBuilding';
import { PATH_HEIGHT, extent, tilesCenter, type TileXY } from './tiles';

/** What a click on a placed object opens: 'main' for the main building, otherwise the PlacedObject id. */
export type ObjectClickTarget = 'main' | number;

/**
 * Prop kind (a key of PROPS) of each shop, by ShopDef.id; docs/art/environment-assets.md lists the choice. Every model
 * stands inside its footprint (size x size tiles, ShopDef.size) at its PROPS scale (props.test.ts), so it is clicked where
 * the shop is.
 */
export const SHOP_PROPS: Readonly<Record<string, string>> = {
  feedingStation: 'stall-green',
  toyBooth: 'stall-red',
  friesBooth: 'fries-cart',
  drinkStand: 'drink-stand',
  restaurant: 'restaurant',
  giftShop: 'gift-shop',
  popcornStand: 'popcorn-stand',
  cafe: 'cafe',
  iceCreamCart: 'ice-cream-cart',
  bakery: 'bakery',
  balloonStand: 'balloon-stand',
  pizzeria: 'pizzeria',
  cottonCandy: 'cotton-candy-stand',
  toyStore: 'toy-store',
  photoBooth: 'photo-booth',
  bookshop: 'bookshop',
  hotDogStand: 'hot-dog-stand',
  safariShop: 'safari-shop',
  coffeeKiosk: 'coffee-kiosk',
  iceCreamParlour: 'ice-cream-parlour',
};

/** Prop kind of each decoration, by DecorationDef.id, like SHOP_PROPS. */
export const DECOR_PROPS: Readonly<Record<string, string>> = {
  rock: 'rock_largeA',
  bush: 'plant_bushLarge',
  tree: 'tree_oak',
  bench: 'stall-bench',
  flowerBed: 'flower-bed',
  lantern: 'lantern',
  bin: 'bin',
  fountain: 'fountain-round',
  treeGroup: 'tree-group',
  statue: 'statue',
  pond: 'pond',
  hedge: 'hedge-row',
  purpleFlowers: 'purple-flowers',
  mushroomRing: 'mushroom-ring',
  stump: 'old-stump',
  pottedPlant: 'potted-plant',
  logPile: 'log-pile',
  hedgeGate: 'hedge-arch',
  tent: 'camp-tent',
  campfire: 'campfire',
  yellowFlowers: 'yellow-flowers',
  palm: 'palm-tree',
  cactusGarden: 'cactus-garden',
  pumpkinPatch: 'pumpkin-patch',
  sandstone: 'sandstone',
  pine: 'tree_pineRoundA',
  autumnTree: 'autumn-tree',
  windmill: 'windmill',
  canoes: 'canoes',
  obelisk: 'obelisk',
  snowyPine: 'snowy-pine',
  palmGrove: 'palm-grove',
  snowyGrove: 'snowy-grove',
  ruins: 'ruins',
  watermill: 'watermill',
  heartGate: 'heart-gate',
  roseBed: 'rose-bed',
  eggNest: 'egg-nest',
  eggTree: 'egg-tree',
  jackOLantern: 'jack-o-lantern',
  ghostTree: 'ghost-tree',
  christmasTree: 'christmas-tree',
  snowman: 'snowman',
};

/** Prop kind of each storage building, by StorageDef.id (COMPOSITES in tools/models/import-props.ts). */
export const STORAGE_PROPS: Readonly<Record<string, string>> = {
  waterTower: 'water-tower',
  foodStore: 'food-store',
};

/** Prop kind of the breeding centre: a stone house with a high roof (COMPOSITES in tools/models/import-props.ts). */
export const CENTRE_PROP = 'breeding-centre';

/** Prop kind of the cake of the park's birthdays (COMPOSITES in tools/models/import-props.ts). */
export const BIRTHDAY_PROP = 'birthday-cake';

/** Prop kind of the entrance gate (Ground). */
export const ENTRANCE_GATE_PROP = 'entrance-gate';

/** Golden angle: successive object ids turn the natural decorations far apart, so neighbours never look alike. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
/**
 * Street furniture pushed from the middle of its path tile into the back (-x, -z) corner by this much, so visitors walk
 * past it; the bench stays in the middle.
 */
const CORNER_OFFSET: Readonly<Record<string, number>> = { lantern: 0.36, bin: 0.22 };

/** Decorations turned by their id; the built ones (bench, lantern, fountain) and the shops stay square to the grid. */
export const TURNED_DECORATIONS: ReadonlySet<string> = new Set([
  'rock',
  'bush',
  'tree',
  'flowerBed',
  'purpleFlowers',
  'yellowFlowers',
  'mushroomRing',
  'stump',
  'palm',
  'pine',
  'autumnTree',
  'snowyPine',
]);

/**
 * One placed model and what a click on it opens. Its clickSize covers its footprint and the model's height, so the
 * object stays clickable on its own tiles while its model is not drawn (PropGroups).
 */
export interface ObjectPropPiece extends PropPlacement {
  target: ObjectClickTarget;
  clickSize: readonly [number, number, number];
}

function piece(kind: string, target: ObjectClickTarget, tiles: readonly TileXY[], lift: number, rotY: number, offset = 0): ObjectPropPiece {
  const def = propDef(kind);
  const center = tilesCenter(tiles);
  const [width, depth] = extent(tiles);
  return {
    target,
    pos: [center[0] - offset, center[1] + lift, center[2] - offset],
    rotY,
    scale: def.scale,
    // Narrowed by twice the offset, so the box of a piece in a corner stays on its own tile.
    clickSize: [width - 2 * offset, def.rawHeight * def.scale, depth - 2 * offset],
  };
}

/** What the model of an object depends on: a placed object, or one still being placed (PlacementGhost). */
export type PropObject = Pick<PlacedObject, 'id' | 'kind' | 'x' | 'y'> & { defId: string; turn?: QuarterTurn };

/** Prop kind of a shop, decoration, storage building or the breeding centre, or undefined for a path or habitat (or an id with no model). */
export function objectProp(obj: PlacedObject | PropObject): string | undefined {
  if (obj.kind === 'centre') return CENTRE_PROP;
  if (obj.kind === 'shop') return SHOP_PROPS[obj.defId];
  if (obj.kind === 'decor') return DECOR_PROPS[obj.defId];
  if (obj.kind === 'storage') return STORAGE_PROPS[obj.defId];
  if (obj.kind === 'birthday') return BIRTHDAY_PROP;
  return undefined;
}

/**
 * The model of one object and its prop kind, or null without one. The player's quarter turns (PlacedObject turn) add to
 * the turn a natural decoration has by its id; the lantern and the bin turn in their corner and stay in it, because the
 * trash of the tile lies outside that corner only (trashLayout).
 */
export function objectPropPiece(obj: PropObject): { kind: string; piece: ObjectPropPiece } | null {
  const kind = objectProp(obj);
  if (!kind) return null;
  const decor = obj.kind === 'decor';
  const lift = decor && getDecoration(obj.defId).pathOnly ? PATH_HEIGHT : 0;
  const own = decor && TURNED_DECORATIONS.has(obj.defId) ? obj.id * GOLDEN_ANGLE : 0;
  const rotY = (own + ((obj.turn ?? 0) * Math.PI) / 2) % (2 * Math.PI);
  return { kind, piece: piece(kind, obj.id, footprint(obj), lift, rotY, decor ? CORNER_OFFSET[obj.defId] : 0) };
}

/**
 * The models of the shops, the decorations, the breeding centre and the main building, as it looks
 * at `level`, grouped by prop kind for PropGroups. A model stands on its footprint's center; street furniture (DecorationDef.pathOnly) stands on the path
 * tile, the lantern and the bin in its corner (CORNER_OFFSET).
 */
export function objectPropPieces(objects: readonly PlacedObject[], level = 1): Map<string, ObjectPropPiece[]> {
  const groups = new Map<string, ObjectPropPiece[]>();
  const add = (kind: string, p: ObjectPropPiece) => {
    const list = groups.get(kind);
    if (list) list.push(p);
    else groups.set(kind, [p]);
  };
  for (const obj of objects) {
    const model = obj.kind === 'path' ? null : objectPropPiece(obj);
    if (model) add(model.kind, model.piece);
  }
  const main = mainBuildingAt(level);
  add(main.prop, { ...piece(main.prop, 'main', main.tiles, 0, 0), pos: [main.at[0], 0, main.at[1]] });
  return groups;
}

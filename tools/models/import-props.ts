// Imports the props (Kenney Nature Kit 2.1, Fantasy Town Kit 2.0, Mini Characters 2.0 and Food Kit 2.0, CC0) into the game
// (docs/art/environment-assets.md lists them).
//   pnpm import-props   every prop kind in PROPS (src/render/props.ts), the one list of prop files
//
// A new prop gets its PROPS row first (with placeholder numbers), then this script; props.test.ts fails until the
// row carries the numbers the script prints. A Fantasy Town prop is named in TOWN_PROPS, a prop put together from
// several files in COMPOSITES (the themed decorations in decorProps.ts), a visitor figure is `visitor-<name>` (the Mini Characters file `character-<name>`, see
// VISITOR_PREFIX); every other kind is the Nature Kit file of the same name (or a PROP_VARIANTS copy).
//
// For each prop kind:
//   - its parts (partsOf) are read from the packs, each scaled, turned around y and placed at its offset, and merged
//     into public/props/<kind>.glb. A skinned Mini Characters file is posed, its skin baked into a joint index per
//     vertex and its walk and idle clips kept (bakePose). The Fantasy Town, Mini Characters and Food Kit colour maps
//     are baked into vertex colours (bakeColormap), the Nature Kit's teal foliage and rock-top colours become the
//     game's greens (FOLIAGE_COLORS), a variant's colours are applied over them, the materials are matte, opaque and
//     lit (see `io` below for KHR_materials_unlit), and the file is pruned and deduplicated.
//   - prints rawRadius and rawHeight (measureProp, src/render/propGeometry.ts), the numbers its PROPS row needs.
// A .glb in public/props that no PROPS kind names is deleted, so the folder always matches PROPS.
//
// Only .glb files and the colour map .png they reference are read from the packs; nothing else in them is opened.
import { Document, Node, NodeIO, Scene, type Primitive } from '@gltf-transform/core';
import { dedup, mergeDocuments, prune, unpartition } from '@gltf-transform/functions';
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { Color, Matrix3, Matrix4, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PALETTE } from '../../src/render/palette';
import { measureProp } from '../../src/render/propGeometry';
import { PROPS } from '../../src/render/props';
import { DECOR_COMPOSITES } from './decorProps';
import { HOLIDAY_COMPOSITES } from './holidayProps';
import { shapeDocument } from './shapes';
import { MAIN_BUILDING_COMPOSITES } from './mainBuilding';
import { QUARTER, wall, type Pack, type Part } from './parts';
import { MAX_VISITOR_JOINTS, VISITOR_CLIPS, VISITOR_JOINTS_EXTRA, VISITOR_JOINT_ATTRIBUTE } from '../../src/render/visitorAnimation';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const PACK_DIRS = {
  nature: join(ROOT, 'model-trial/assets/nature-kit/Models/GLTF format'),
  town: join(ROOT, 'model-trial/assets/fantasy-town-kit/Models/GLB format'),
  characters: join(ROOT, 'model-trial/assets/mini-characters/Models/GLB format'),
  food: join(ROOT, 'model-trial/assets/food-kit/Models/GLB format'),
} as const satisfies Record<Pack, string>;
const PROPS_DIR = join(ROOT, 'public/props');

/**
 * Nature Kit material name -> game colour. The kit's foliage (`leafsGreen`, `leafsDark`) and its grass, which also
 * tops the rocks (`grass`), are teal; every other material keeps its colour. The Fantasy Town materials (`colormap`,
 * `Water`) have other names, so this leaves them alone.
 */
const FOLIAGE_COLORS: Readonly<Record<string, string>> = {
  grass: PALETTE.bush,
  leafsGreen: PALETTE.leaf,
  leafsDark: PALETTE.leafDark,
};

/** Warm sandstone for the desert rocks: the kit's blue-grey `stone` and its white `_defaultMat` faces. */
const SANDSTONE_COLORS: Readonly<Record<string, string>> = {
  stone: PALETTE.sandstone,
  _defaultMat: PALETTE.sandstoneLight,
};

/** Prop kinds that are a recoloured copy of a Nature Kit file: kind -> source file name and material colours. */
const PROP_VARIANTS: Readonly<Record<string, { source: string; colors: Readonly<Record<string, string>> }>> = {
  stone_tallF_sand: { source: 'stone_tallF', colors: SANDSTONE_COLORS },
  stone_tallG_sand: { source: 'stone_tallG', colors: SANDSTONE_COLORS },
};

/** Prop kinds that are the Fantasy Town file of the same name. */
const TOWN_PROPS: ReadonlySet<string> = new Set(['fountain-round', 'lantern', 'stall-bench', 'stall-green', 'stall-red']);

/**
 * A visitor figure kind is this prefix and a Mini Characters name: `visitor-male-b` is `character-male-b.glb`.
 */
const VISITOR_PREFIX = 'visitor-';
/**
 * The clip whose first frame a visitor figure is frozen in. The kit's `static` clip is its bind pose, a T-pose with the
 * arms held out level; the first frame of `idle` has them lowered by 45 degrees, which reads as a person standing.
 */
const VISITOR_POSE = 'idle';

/** A middle swatch of the Fantasy Town teal roofs in their colour map (`roof-point`, `roof-flat` run from #45a087 to #61c3ae). */
const TOWN_TEAL_ROOF = '#56b59e';

/**
 * Part colours that tint a Fantasy Town part so its teal roof swatch becomes `target`. Every Fantasy Town file has the
 * one material `colormap`, whose colour factor multiplies the baked vertex colours of the whole part (recolor,
 * mergedProp), so a tint can only lower a channel: a channel the target has above the teal is left at the teal's.
 * It tints every swatch of the part: the safari shop's `roof` has a grey end wall and wood trim, which roofGreen turns
 * warm grey and rust; the bookshop's `roof-window` keeps its teal, because every tint turns its wooden dormers maroon or
 * repeats another shop's roof colour.
 */
function roofTint(target: string): Readonly<Record<string, string>> {
  const t = new Color(target);
  const teal = new Color(TOWN_TEAL_ROOF);
  const factor = new Color(Math.min(1, t.r / teal.r), Math.min(1, t.g / teal.g), Math.min(1, t.b / teal.b));
  return { colormap: `#${factor.getHexString()}` };
}

/** A square deck of planks `size` wide on four posts, its top about `height` above the ground, around `at`. */
function deck([x, y, z]: readonly [number, number, number], size: number, height: number): Part[] {
  const post = size * 0.4;
  return [
    ...[-post, post].flatMap((dx) => [-post, post].map((dz): Part => ({ pack: 'town', file: 'pillar-wood', at: [x + dx, y, z + dz], scale: height }))),
    { pack: 'town', file: 'planks', at: [x, y + height, z], scale: size },
  ];
}

/** Height of the posts of the animals' shelter. */
const SHELTER_POST = 1.45;

/** Prop kinds put together from several files, in glTF units with y = 0 on the ground. */
const COMPOSITES: Readonly<Record<string, readonly Part[]>> = {
  // The number of the birthday goes on the front of its base (BirthdayPlate).
  'birthday-cake': [
    { pack: 'nature', file: 'statue_block', scale: [2, 0.857, 2] },
    { pack: 'food', file: 'cake-birthday', at: [0, 0.3, 0], scale: 1.1 },
  ],
  // The pieces of food on an animal's tray (src/render/foodPile.ts), each a Food Kit file as it is.
  'food-fish': [{ pack: 'food', file: 'fish' }],
  'food-meat': [{ pack: 'food', file: 'meat-raw' }],
  'food-ribs': [{ pack: 'food', file: 'meat-ribs' }],
  'food-apple': [{ pack: 'food', file: 'apple' }],
  'food-orange': [{ pack: 'food', file: 'orange' }],
  'food-banana': [{ pack: 'food', file: 'banana' }],
  // The drink stand: the open stall with a lantern at one corner and a large soda cup on the counter as its sign.
  'drink-stand': [
    { pack: 'town', file: 'stall' },
    { pack: 'town', file: 'lantern', at: [0.4, 0, 0.38] },
    { pack: 'food', file: 'soda', at: [0.15, 0.366, -0.3], scale: 1.8 },
  ],
  // The fries booth: the Fantasy Town high cart with a large carton of fries on its hood as its sign.
  'fries-cart': [
    { pack: 'town', file: 'cart-high' },
    { pack: 'food', file: 'fries', at: [0, 0.82, 0.05], rotY: -QUARTER / 2, scale: 2 },
  ],
  // The main building: two cells along x (MAIN_BUILDING_STAGES, src/render/mainBuilding.ts; its larger stages are in mainBuilding.ts), the door on the +z side, which
  // the camera sees (CAMERA_AZIMUTH, src/render/view.ts), windows on the other walls, and on each cell a gable roof
  // (closed at both ends, ridge along x) resting on the 1 unit high walls.
  'main-building': [
    wall('wall-wood-door', -0.5, -QUARTER),
    wall('wall-wood-window-shutters', -0.5, Math.PI),
    wall('wall-wood-window-shutters', -0.5, QUARTER),
    wall('wall-wood-window-shutters', 0.5, -QUARTER),
    wall('wall-wood-window-shutters', 0.5, 0),
    wall('wall-wood-window-shutters', 0.5, QUARTER),
    { pack: 'town', file: 'roof-gable', at: [-0.5, 1, 0] },
    { pack: 'town', file: 'roof-gable', at: [0.5, 1, 0] },
  ],
  // The breeding centre (2 x 2 tiles): laid out like the main building, two cells along x with the door on the +z side,
  // but stone walls with glass windows and a high gable roof, so it is not taken for the wooden main building.
  'breeding-centre': [
    wall('wall-door', -0.5, -QUARTER),
    wall('wall-window-glass', -0.5, Math.PI),
    wall('wall-window-glass', -0.5, QUARTER),
    wall('wall-window-glass', 0.5, -QUARTER),
    wall('wall-window-glass', 0.5, 0),
    wall('wall-window-glass', 0.5, QUARTER),
    { pack: 'town', file: 'roof-high-gable', at: [-0.5, 1, 0] },
    { pack: 'town', file: 'roof-high-gable', at: [0.5, 1, 0] },
  ],
  // The food store (2 x 2 tiles): a barn laid out like the main building, two cells along x, with a wide doorway on
  // the +z side and cross-braced wooden walls, so it is not taken for the main building or the breeding centre.
  'food-store': [
    wall('wall-wood-doorway-square-wide', -0.5, -QUARTER),
    wall('wall-wood-doorway-square-wide', 0.5, -QUARTER),
    wall('wall-wood-detail-cross', -0.5, Math.PI),
    wall('wall-wood-detail-cross', -0.5, QUARTER),
    wall('wall-wood-detail-cross', 0.5, 0),
    wall('wall-wood-detail-cross', 0.5, QUARTER),
    { pack: 'town', file: 'roof-gable', at: [-0.5, 1, 0] },
    { pack: 'town', file: 'roof-gable', at: [0.5, 1, 0] },
  ],
  // The water tower: a round wooden tank with a pointed roof on a plank platform, raised on four two-storey wooden legs.
  'water-tower': [
    ...[-0.42, 0.42].flatMap((x) =>
      [-0.42, 0.42].flatMap((z): Part[] => [
        { pack: 'town', file: 'pillar-wood', at: [x, 0, z] },
        { pack: 'town', file: 'pillar-wood', at: [x, 1, z] },
      ]),
    ),
    { pack: 'town', file: 'planks', at: [0, 2, 0] },
    { pack: 'town', file: 'wall-wood-rounded', at: [0, 2.06, 0] },
    { pack: 'town', file: 'roof-point', at: [0, 3.06, 0] },
  ],
  // The restaurant (2 x 2 tiles): laid out like the main building, two cells along x, but stone walls with a round
  // doorway and round windows under a detailed gable roof, so it reads as a finer house than the wooden booths.
  restaurant: [
    wall('wall-doorway-round', -0.5, -QUARTER),
    wall('wall-window-round', 0.5, -QUARTER),
    wall('wall-window-round', -0.5, Math.PI),
    wall('wall-window-round', -0.5, QUARTER),
    wall('wall-window-round', 0.5, 0),
    wall('wall-window-round', 0.5, QUARTER),
    { pack: 'town', file: 'roof-gable-detail', at: [-0.5, 1, 0] },
    { pack: 'town', file: 'roof-gable-detail', at: [0.5, 1, 0] },
  ],
  // The gift shop (2 x 2 tiles): a wooden shop with glass windows and a red and a green banner on its front.
  'gift-shop': [
    wall('wall-wood-doorway-round', -0.5, -QUARTER),
    wall('wall-wood-window-glass', 0.5, -QUARTER),
    wall('wall-wood-window-glass', -0.5, Math.PI),
    wall('wall-wood-window-glass', -0.5, QUARTER),
    wall('wall-wood-window-glass', 0.5, 0),
    wall('wall-wood-window-glass', 0.5, QUARTER),
    { pack: 'town', file: 'banner-red', at: [-0.5, 0, 0.09], rotY: -QUARTER },
    { pack: 'town', file: 'banner-green', at: [0.5, 0, 0.09], rotY: -QUARTER },
    { pack: 'town', file: 'roof-gable', at: [-0.5, 1, 0] },
    { pack: 'town', file: 'roof-gable', at: [0.5, 1, 0] },
  ],
  // The popcorn stand: a counter under a red pyramid roof on four wooden posts, a kiosk unlike the open canopy stalls,
  // with a large corn cob on the roof's tip as its sign.
  'popcorn-stand': [
    { pack: 'town', file: 'stall', rotY: QUARTER },
    ...[-0.38, 0.38].flatMap((x) => [-0.38, 0.38].map((z): Part => ({ pack: 'town', file: 'pillar-wood', at: [x, 0, z] }))),
    { pack: 'town', file: 'roof-high-point', at: [0, 1, 0] },
    { pack: 'food', file: 'corn', at: [0, 1.9, 0], scale: 2 },
  ],
  // The cafe (2 x 2 tiles): wooden walls with round windows under two pyramid roofs tinted blue (the toy store's are
  // red), an awning and a bench and a stool out front: the only blue roofs and the only terrace. Its sign is a large
  // cupcake on the awning.
  cafe: [
    wall('wall-wood-doorway-square', -0.5, -QUARTER),
    wall('wall-wood-window-round', 0.5, -QUARTER),
    wall('wall-wood-window-round', -0.5, Math.PI),
    wall('wall-wood-window-round', -0.5, QUARTER),
    wall('wall-wood-window-round', 0.5, 0),
    wall('wall-wood-window-round', 0.5, QUARTER),
    { pack: 'town', file: 'roof-point', at: [-0.5, 1, 0], colors: roofTint(PALETTE.roofBlue) },
    { pack: 'town', file: 'roof-point', at: [0.5, 1, 0], colors: roofTint(PALETTE.roofBlue) },
    { pack: 'town', file: 'overhang', at: [0.5, 0, 0.5], rotY: -QUARTER },
    { pack: 'town', file: 'stall-bench', at: [0.5, 0, 0.88], rotY: QUARTER },
    { pack: 'town', file: 'stall-stool', at: [-0.05, 0, 0.86] },
    { pack: 'food', file: 'cupcake', at: [0.5, 1, 0.74], scale: 1.8 },
  ],
  // The ice cream cart: the low cart with a teal parasol (a post and a small pyramid roof), unlike the fries cart's hood,
  // with a large ice cream cone on the parasol's tip as its sign.
  'ice-cream-cart': [
    { pack: 'town', file: 'cart', at: [0, 0, -0.03] },
    { pack: 'town', file: 'pillar-wood', at: [0, 0.3, 0] },
    { pack: 'town', file: 'roof-point', at: [0, 1.2, 0] },
    { pack: 'food', file: 'ice-cream', at: [0, 1.62, 0], scale: 1.6 },
  ],
  // The bakery (2 x 2 tiles): stone walls with small windows, a red roof sloping down to the front with two dormers
  // (the bookshop's is teal), a capped oven chimney and a large baguette along the ridge as its sign.
  bakery: [
    wall('wall-doorway-square', -0.5, -QUARTER),
    wall('wall-window-small', 0.5, -QUARTER),
    wall('wall-window-small', -0.5, Math.PI),
    wall('wall-window-small', -0.5, QUARTER),
    wall('wall-window-small', 0.5, 0),
    wall('wall-window-small', 0.5, QUARTER),
    { pack: 'town', file: 'roof-high-window', at: [-0.5, 1, 0], rotY: QUARTER },
    { pack: 'town', file: 'roof-high-window', at: [0.5, 1, 0], rotY: QUARTER },
    { pack: 'town', file: 'chimney', at: [0.5, 1, 0.2], rotY: QUARTER },
    { pack: 'town', file: 'chimney-top', at: [0.5, 2, 0.2], rotY: QUARTER },
    { pack: 'food', file: 'loaf-baguette', at: [-0.2, 2.1, -0.42], scale: 1.6 },
  ],
  // The balloon stand: a counter in front of a wooden rack hung with a red and a green banner.
  'balloon-stand': [
    { pack: 'town', file: 'stall', at: [0, 0, 0.12], rotY: QUARTER },
    { pack: 'town', file: 'poles-horizontal', rotY: QUARTER },
    { pack: 'town', file: 'banner-red', at: [-0.25, 0, -0.05], rotY: QUARTER },
    { pack: 'town', file: 'banner-green', at: [0.25, 0, -0.05], rotY: QUARTER },
  ],
  // The pizzeria (2 x 2 tiles): stone walls with stone-framed windows and a wide doorway under a flat red roof with a
  // chimney for the oven, and a lantern at the corner: the only flat red roof. Its sign is a large pizza on the roof.
  pizzeria: [
    wall('wall-doorway-square-wide', -0.5, -QUARTER),
    wall('wall-window-stone', 0.5, -QUARTER),
    wall('wall-window-stone', -0.5, Math.PI),
    wall('wall-window-stone', -0.5, QUARTER),
    wall('wall-window-stone', 0.5, 0),
    wall('wall-window-stone', 0.5, QUARTER),
    { pack: 'town', file: 'roof-high-flat', at: [-0.5, 1, 0] },
    { pack: 'town', file: 'roof-high-flat', at: [0.5, 1, 0] },
    { pack: 'town', file: 'chimney', at: [-0.5, 1.12, -0.1], rotY: QUARTER },
    { pack: 'town', file: 'lantern', at: [0.95, 0, 0.62] },
    { pack: 'food', file: 'pizza', at: [0.42, 1.14, 0.05], scale: 1.4 },
  ],
  // The cotton candy stand: the Nature Kit's small pink tent with a stool, the only one-tile shop that is a tent, and a
  // large lollipop beside it as its sign, turned to face the camera.
  'cotton-candy-stand': [
    { pack: 'nature', file: 'tent_smallOpen', at: [0, 0, -0.05] },
    { pack: 'town', file: 'stall-stool', at: [0.18, 0, 0.3] },
    { pack: 'food', file: 'lollypop', at: [-0.25, 0, 0.25], rotY: -QUARTER / 2, scale: 1.6 },
  ],
  // The toy store (2 x 2 tiles): wooden walls with small windows and a wide doorway under two red pyramid roofs, with a
  // red and a green banner on its side wall (the gift shop has teal gable roofs and its banners in front).
  'toy-store': [
    wall('wall-wood-doorway-square-wide', -0.5, -QUARTER),
    wall('wall-wood-window-small', 0.5, -QUARTER),
    wall('wall-wood-window-small', -0.5, Math.PI),
    wall('wall-wood-window-small', -0.5, QUARTER),
    wall('wall-wood-window-small', 0.5, 0),
    wall('wall-wood-window-small', 0.5, QUARTER),
    { pack: 'town', file: 'roof-high-point', at: [-0.5, 1, 0] },
    { pack: 'town', file: 'roof-high-point', at: [0.5, 1, 0] },
    { pack: 'town', file: 'banner-red', at: [0.62, 0, -0.25] },
    { pack: 'town', file: 'banner-green', at: [0.62, 0, 0.25] },
  ],
  // The photo booth: wooden poles on three sides under a flat teal roof, a red banner as the curtain of its open front
  // and a stool inside.
  'photo-booth': [
    { pack: 'town', file: 'poles' },
    { pack: 'town', file: 'poles', rotY: Math.PI },
    { pack: 'town', file: 'poles', rotY: QUARTER },
    { pack: 'town', file: 'banner-red', at: [0, 0, 0.05], rotY: -QUARTER },
    { pack: 'town', file: 'roof-flat', at: [0, 1, 0] },
    { pack: 'town', file: 'stall-stool' },
  ],
  // The bookshop (2 x 2 tiles): wooden walls with stone-framed windows, a teal roof sloping down to the front with two
  // dormers, and two lanterns by the door.
  bookshop: [
    wall('wall-wood-door', -0.5, -QUARTER),
    wall('wall-wood-window-stone', 0.5, -QUARTER),
    wall('wall-wood-window-stone', -0.5, Math.PI),
    wall('wall-wood-window-stone', -0.5, QUARTER),
    wall('wall-wood-window-stone', 0.5, 0),
    wall('wall-wood-window-stone', 0.5, QUARTER),
    { pack: 'town', file: 'roof-window', at: [-0.5, 1, 0], rotY: QUARTER },
    { pack: 'town', file: 'roof-window', at: [0.5, 1, 0], rotY: QUARTER },
    { pack: 'town', file: 'lantern', at: [-0.95, 0, 0.62] },
    { pack: 'town', file: 'lantern', at: [0.05, 0, 0.62] },
  ],
  // The hot dog stand: a counter under a teal gable roof on four wooden posts, with two stools in front and a large hot
  // dog on the ridge as its sign.
  'hot-dog-stand': [
    { pack: 'town', file: 'stall', at: [0, 0, -0.1], rotY: QUARTER },
    ...[-0.38, 0.38].flatMap((x) => [-0.38, 0.38].map((z): Part => ({ pack: 'town', file: 'pillar-wood', at: [x, 0, z] }))),
    { pack: 'town', file: 'roof-gable-top', at: [0, 1, 0] },
    { pack: 'town', file: 'stall-stool', at: [-0.2, 0, 0.33] },
    { pack: 'town', file: 'stall-stool', at: [0.2, 0, 0.33] },
    { pack: 'food', file: 'hot-dog', at: [0, 1.3, 0], scale: 1.5 },
  ],
  // The safari shop (2 x 2 tiles): cross-braced wooden walls and a wide curved doorway under a roof sloping down to the
  // front, tinted green, a fence along its side and the Nature Kit's large tent out front, a camp outfitter.
  'safari-shop': [
    wall('wall-wood-doorway-square-wide-curved', -0.5, -QUARTER),
    wall('wall-wood-detail-diagonal', 0.5, -QUARTER),
    wall('wall-wood-detail-diagonal', -0.5, Math.PI),
    wall('wall-wood-detail-diagonal', -0.5, QUARTER),
    wall('wall-wood-detail-diagonal', 0.5, 0),
    wall('wall-wood-detail-diagonal', 0.5, QUARTER),
    { pack: 'town', file: 'roof', at: [-0.5, 1, 0], rotY: QUARTER, colors: roofTint(PALETTE.roofGreen) },
    { pack: 'town', file: 'roof', at: [0.5, 1, 0], rotY: QUARTER, colors: roofTint(PALETTE.roofGreen) },
    { pack: 'town', file: 'fence', at: [0.6, 0, 0] },
    { pack: 'nature', file: 'tent_detailedOpen', at: [0.45, 0, 0.75] },
  ],
  // The coffee kiosk: a one-cell hut with small windows under a teal pyramid roof, the only one-tile shop with walls,
  // with a large cup of coffee on the roof's tip as its sign.
  'coffee-kiosk': [
    wall('wall-wood-window-small', 0, -QUARTER),
    wall('wall-wood', 0, Math.PI),
    wall('wall-wood', 0, QUARTER),
    wall('wall-wood-window-small', 0, 0),
    { pack: 'town', file: 'roof-point', at: [0, 1, 0] },
    { pack: 'food', file: 'cup-coffee', at: [0, 1.42, 0], scale: 2.5 },
  ],
  // The ice cream parlour (2 x 2 tiles): stone walls with glass windows and a round doorway under a flat roof tinted
  // slate, with an awning over each front wall and two stools: the only slate roof. Its sign is a large sundae on the
  // roof.
  'ice-cream-parlour': [
    wall('wall-doorway-round', -0.5, -QUARTER),
    wall('wall-window-glass', 0.5, -QUARTER),
    wall('wall-window-glass', -0.5, Math.PI),
    wall('wall-window-glass', -0.5, QUARTER),
    wall('wall-window-glass', 0.5, 0),
    wall('wall-window-glass', 0.5, QUARTER),
    { pack: 'town', file: 'roof-flat', at: [-0.5, 1, 0], colors: roofTint(PALETTE.roofSlate) },
    { pack: 'town', file: 'roof-flat', at: [0.5, 1, 0], colors: roofTint(PALETTE.roofSlate) },
    { pack: 'town', file: 'overhang', at: [-0.5, 0, 0.5], rotY: -QUARTER },
    { pack: 'town', file: 'overhang', at: [0.5, 0, 0.5], rotY: -QUARTER },
    { pack: 'town', file: 'stall-stool', at: [0.3, 0, 0.85] },
    { pack: 'town', file: 'stall-stool', at: [0.75, 0, 0.85] },
    { pack: 'food', file: 'sundae', at: [0.5, 1.126, 0], scale: 2 },
  ],
  // The tree group (2 x 2 tiles): three different trees close together, a small grove.
  'tree-group': [
    { pack: 'nature', file: 'tree_default', at: [-0.42, 0, -0.38] },
    { pack: 'nature', file: 'tree_oak', at: [0.45, 0, -0.25], rotY: 1.3 },
    { pack: 'nature', file: 'tree_fat', at: [-0.05, 0, 0.45], rotY: 2.6 },
  ],
  // The statue (2 x 2 tiles): a stone head on a stone block.
  statue: [
    { pack: 'nature', file: 'statue_block' },
    { pack: 'nature', file: 'statue_head', at: [0, 0.35, 0] },
  ],
  // The pond (3 x 3 tiles): a stone-rimmed pool of nine Fantasy Town fountain pieces (four corners, four edges and the
  // middle), with lily pads on the water.
  pond: [
    ...[-1, 0, 1].flatMap((x) =>
      [-1, 0, 1].map((z): Part => {
        if (x === 0 && z === 0) return { pack: 'town', file: 'fountain-center' };
        const corner = x !== 0 && z !== 0;
        // Turned so the rim runs along the pool's outside. Turning by r takes the direction at angle a (measured as
        // atan2(x, z)) to a + r. An edge piece has its rim on its +z side (a = 0), a corner piece along its -x and -z
        // sides (a = -3/4 PI), so each is turned from there to the piece's own direction from the middle.
        const rotY = Math.atan2(x, z) + (corner ? (3 * Math.PI) / 4 : 0);
        return { pack: 'town', file: corner ? 'fountain-corner' : 'fountain-edge', at: [x, 0, z], rotY };
      }),
    ),
    { pack: 'nature', file: 'lily_large', at: [-0.4, 0.2, 0.3] },
    { pack: 'nature', file: 'lily_small', at: [0.45, 0.2, -0.35], rotY: 1.2 },
    { pack: 'nature', file: 'lily_large', at: [0.25, 0.2, 0.55], rotY: 2.4 },
  ],
  // The equipment of the habitats (src/render/equipment.ts). The pool: a round basin with rocks and a lily pad.
  'animal-pool': [
    { pack: 'town', file: 'fountain-round' },
    ...[0.4, 1.5, 2.3, 3.6, 4.4, 5.6].map((a, i): Part => ({
      pack: 'nature', file: i % 2 ? 'stone_smallA' : 'stone_smallC', at: [0.92 * Math.sin(a), 0, 0.92 * Math.cos(a)], rotY: a * 2, scale: 1.2,
    })),
    { pack: 'nature', file: 'lily_large', at: [-0.35, 0.2, 0.1], scale: 1.3 },
  ],
  // The climbing frame: a low and a high wooden deck on posts, with a tree stump beside each.
  'climbing-frame': [
    ...deck([0.28, 0, 0.28], 0.62, 0.42),
    ...deck([-0.3, 0, -0.3], 0.62, 0.85),
    { pack: 'nature', file: 'stump_round', at: [-0.38, 0, 0.36], scale: 1.5 },
    { pack: 'nature', file: 'stump_roundDetailed', at: [0.4, 0, -0.38], scale: 1.9 },
  ],
  // The shelter: a gable roof tinted green on four slim posts, high enough for a zebra. It is turned by an eighth, so on the
  // map no post stands between the camera and the animals under it.
  'animal-shelter': [
    ...[0, 1, 2, 3].map((i): Part => ({
      pack: 'town', file: 'pillar-wood', at: [0.55 * Math.sin(i * QUARTER), 0, 0.55 * Math.cos(i * QUARTER)], rotY: QUARTER / 2, scale: [0.7, SHELTER_POST, 0.7],
    })),
    { pack: 'town', file: 'roof-gable', at: [0, SHELTER_POST, 0], rotY: -QUARTER / 2, colors: roofTint(PALETTE.roofGreen) },
  ],
  // The bin: the Nature Kit's wooden bucket, painted green so it reads as a bin and not as a wooden prop.
  bin: [{ pack: 'nature', file: 'pot_small', colors: { wood: '#5b8f5f', woodBarkDark: '#3f6b47' } }],
  // The entrance gate: the hedge gate (on the +x cell edge, x from 0.1 to 0.5) turned to run along x and moved so its
  // middle is on the origin: it stands across the entrance approach, which runs along z.
  'entrance-gate': [{ pack: 'town', file: 'hedge-large-gate', at: [0, 0, -0.3], rotY: -QUARTER }],
  // The flower bed: red and yellow flowers in a tight cluster.
  'flower-bed': [
    { pack: 'nature', file: 'flower_redA' },
    { pack: 'nature', file: 'flower_yellowB', at: [0.2, 0, 0.12], rotY: 1.1 },
    { pack: 'nature', file: 'flower_yellowB', at: [-0.2, 0, 0.1], rotY: 2.3 },
    { pack: 'nature', file: 'flower_yellowB', at: [0.02, 0, -0.21], rotY: 0.4 },
    { pack: 'nature', file: 'flower_redA', at: [0.17, 0, -0.16], rotY: 2.8 },
    { pack: 'nature', file: 'flower_redA', at: [-0.15, 0, -0.14], rotY: 4.1 },
    { pack: 'nature', file: 'flower_redA', at: [-0.02, 0, 0.22], rotY: 5.2 },
  ],
};

function partsOf(kind: string): readonly Part[] {
  const composite = COMPOSITES[kind] ?? DECOR_COMPOSITES[kind] ?? HOLIDAY_COMPOSITES[kind] ?? MAIN_BUILDING_COMPOSITES[kind];
  if (composite) return composite;
  const variant = PROP_VARIANTS[kind];
  if (variant) return [{ pack: 'nature', file: variant.source, colors: variant.colors }];
  if (kind.startsWith(VISITOR_PREFIX)) {
    return [{ pack: 'characters', file: `character-${kind.slice(VISITOR_PREFIX.length)}`, pose: VISITOR_POSE }];
  }
  return [{ pack: TOWN_PROPS.has(kind) ? 'town' : 'nature', file: kind }];
}

/** sRGB 0..255 -> linear 0..1, the colour space of glTF vertex colours. */
function srgbToLinear(v: number): number {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

interface Pixels {
  data: Uint8Array;
  width: number;
  height: number;
}
/** Decoded colour maps by their PNG bytes as text, so the colour map every Fantasy Town file shares decodes once. */
const decoded = new Map<string, Promise<Pixels>>();
function decode(png: Uint8Array): Promise<Pixels> {
  const key = Buffer.from(png).toString('base64');
  let p = decoded.get(key);
  if (!p) {
    p = sharp(png)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
      .then(({ data, info }) => ({ data, width: info.width, height: info.height }));
    decoded.set(key, p);
  }
  return p;
}

/**
 * Replaces the colour map of every textured primitive by vertex colours: the texel under each vertex's UV (nearest;
 * glTF UV (0, 0) is the image's top-left corner; a UV outside [0, 1] throws), in linear colour. The Fantasy Town colour map is made of
 * flat swatches and vertical gradients, and every triangle's UVs stay inside one swatch, so interpolating the three
 * corner texels reproduces the texture: on every Fantasy Town file used here at most 1/255 off, measured at 15 points
 * per triangle when this was written. The Mini Characters colour map is built the same way; on the four visitor files
 * the same measurement (15 random points per triangle) found at most 1.3/255. The Food Kit colour map has the same
 * layout, but its gradients are less even inside a triangle: on the Food Kit files used here the same measurement found
 * at most 18/255 (a shade within the right colour, never another colour). The Mini Characters and Food Kit materials
 * carry a KHR_texture_transform that only names texCoord 0 (no offset, scale or turn), so dropping it with the other
 * extensions changes no UV. The UVs and tangents are dropped, and with them the texture (prune).
 */
async function bakeColormap(doc: Document): Promise<void> {
  const prims: Primitive[] = doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives());
  for (const prim of prims) {
    const texture = prim.getMaterial()?.getBaseColorTexture();
    if (!texture) continue;
    const png = texture.getImage();
    const uv = prim.getAttribute('TEXCOORD_0');
    if (!png || !uv) throw new Error(`textured primitive without ${png ? 'UVs' : 'image'}`);
    const { data, width, height } = await decode(png);
    const n = uv.getCount();
    const colors = new Float32Array(n * 3);
    const t = [0, 0];
    for (let i = 0; i < n; i++) {
      uv.getElement(i, t);
      const [u, v] = [t[0]!, t[1]!];
      // glTF samples REPEAT by default; clamping a UV outside [0, 1] to the edge would bake a wrong color.
      if (u < 0 || u > 1 || v < 0 || v > 1) throw new Error(`UV (${u}, ${v}) outside [0, 1]: the bake does not wrap`);
      const x = Math.min(width - 1, Math.floor(u * width));
      const y = Math.min(height - 1, Math.floor(v * height));
      const k = (y * width + x) * 4;
      colors.set([srgbToLinear(data[k]!), srgbToLinear(data[k + 1]!), srgbToLinear(data[k + 2]!)], i * 3);
    }
    const buffer = doc.getRoot().listBuffers()[0] ?? null;
    prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setArray(colors).setBuffer(buffer));
    prim.setAttribute('TEXCOORD_0', null);
    prim.setAttribute('TANGENT', null);
  }
  for (const m of doc.getRoot().listMaterials()) m.setBaseColorTexture(null);
}

/**
 * Freezes a skinned file in the first frame of `pose` and makes it a plain, unskinned mesh, so mergedProp
 * (src/render/propGeometry.ts) can merge it like any prop, keeping what the visitor animation needs
 * (src/render/visitorAnimation.ts):
 *   - every channel of `pose` sets its joint node to its first keyframe, and the joint nodes keep that base pose;
 *   - every vertex of a skinned mesh is bound to exactly one joint (rigid skinning; anything else throws) and is moved
 *     as glTF skinning moves it (joint world matrix times inverse bind matrix), its normal by that matrix's normal
 *     matrix;
 *   - the joint becomes the VISITOR_JOINT_ATTRIBUTE vertex attribute, an index into the joint names the scene's
 *     extras list under VISITOR_JOINTS_EXTRA;
 *   - the clips in `keep` stay, every other clip, the skins and the joint and weight attributes go.
 * Throws on what this would get wrong: a cubic-spline or morph-weight channel, a skinned node with a transform of its
 * own (glTF skinning ignores it, three would apply it on top of the baked pose), morph targets, a second joint set, a
 * missing clip, or a skinned mesh used by several nodes (it would be posed twice).
 */
function bakePose(doc: Document, pose: string, keep: readonly string[]): void {
  const root = doc.getRoot();
  const anim = root.listAnimations().find((a) => a.getName() === pose);
  if (!anim) throw new Error(`no clip ${pose}`);
  for (const name of keep) if (!root.listAnimations().some((a) => a.getName() === name)) throw new Error(`no clip ${name}`);
  for (const channel of anim.listChannels()) {
    const node = channel.getTargetNode();
    const sampler = channel.getSampler();
    const out = sampler?.getOutput();
    if (!node || !sampler || !out) throw new Error(`clip ${pose}: incomplete channel`);
    const v: number[] = [];
    out.getElement(0, v);
    const path = channel.getTargetPath();
    if (path === 'translation') node.setTranslation([v[0]!, v[1]!, v[2]!]);
    else if (path === 'rotation') node.setRotation([v[0]!, v[1]!, v[2]!, v[3]!]);
    else if (path === 'scale') node.setScale([v[0]!, v[1]!, v[2]!]);
    else throw new Error(`clip ${pose}: ${path} channel`);
  }
  for (const a of root.listAnimations()) {
    for (const s of a.listSamplers()) if (s.getInterpolation() === 'CUBICSPLINE') throw new Error(`clip ${a.getName()}: cubic-spline channel`);
    for (const c of a.listChannels()) if (c.getTargetPath() === 'weights') throw new Error(`clip ${a.getName()}: morph-weight channel`);
  }
  const buffer = root.listBuffers()[0] ?? null;
  /** Every skin's joints, in the order they are first met: the joint attribute indexes this list. */
  const jointNodes: Node[] = [];
  for (const node of root.listNodes()) {
    const skin = node.getSkin();
    if (!skin) continue;
    const mesh = node.getMesh();
    const ibm = skin.getInverseBindMatrices();
    if (!mesh || !ibm) throw new Error(`skinned node ${node.getName()} without mesh or inverse bind matrices`);
    if (mesh.listParents().filter((p) => p instanceof Node).length > 1) throw new Error(`skinned mesh ${mesh.getName()} is shared`);
    if (!new Matrix4().fromArray(node.getMatrix()).equals(new Matrix4())) throw new Error(`skinned node ${node.getName()} has a transform`);
    const e: number[] = [];
    const skinJoints = skin.listJoints();
    const jointMatrices = skinJoints.map((joint, i) => {
      ibm.getElement(i, e);
      return new Matrix4().fromArray(joint.getWorldMatrix()).multiply(new Matrix4().fromArray(e));
    });
    const jointIndex = skinJoints.map((joint) => {
      if (!jointNodes.includes(joint)) jointNodes.push(joint);
      // The joint index is written as a byte (vertexJoints); a larger one would wrap round.
      if (jointNodes.length > MAX_VISITOR_JOINTS) throw new Error(`more than ${MAX_VISITOR_JOINTS} joints`);
      return jointNodes.indexOf(joint);
    });
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION');
      const nrm = prim.getAttribute('NORMAL');
      const joints = prim.getAttribute('JOINTS_0');
      const weights = prim.getAttribute('WEIGHTS_0');
      if (!pos || !joints || !weights) throw new Error(`skinned mesh ${mesh.getName()} without positions, joints or weights`);
      if (prim.getAttribute('JOINTS_1')) throw new Error(`skinned mesh ${mesh.getName()} has a second joint set`);
      if (prim.listTargets().length > 0) throw new Error(`skinned mesh ${mesh.getName()} has morph targets`);
      const n = pos.getCount();
      const positions = new Float32Array(n * 3);
      const normals = new Float32Array(n * 3);
      const vertexJoints = new Uint8Array(n);
      const normalMatrix = new Matrix3();
      const p = new Vector3();
      const j: number[] = [];
      const w: number[] = [];
      const t: number[] = [];
      for (let i = 0; i < n; i++) {
        joints.getElement(i, j);
        weights.getElement(i, w);
        const k = w.findIndex((weight) => Math.abs(weight - 1) <= 1e-3);
        if (k < 0) throw new Error(`skinned mesh ${mesh.getName()}: vertex ${i} is not bound to exactly one joint`);
        const m = jointMatrices[j[k]!];
        const index = jointIndex[j[k]!];
        if (!m || index === undefined) throw new Error(`skinned mesh ${mesh.getName()}: joint ${j[k]} out of range`);
        vertexJoints[i] = index;
        pos.getElement(i, t);
        positions.set(p.set(t[0]!, t[1]!, t[2]!).applyMatrix4(m).toArray(), i * 3);
        if (nrm) {
          nrm.getElement(i, t);
          normals.set(p.set(t[0]!, t[1]!, t[2]!).applyMatrix3(normalMatrix.getNormalMatrix(m)).normalize().toArray(), i * 3);
        }
      }
      prim.setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(positions).setBuffer(buffer));
      if (nrm) prim.setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(normals).setBuffer(buffer));
      prim.setAttribute(VISITOR_JOINT_ATTRIBUTE, doc.createAccessor().setType('SCALAR').setArray(vertexJoints).setBuffer(buffer));
      prim.setAttribute('JOINTS_0', null);
      prim.setAttribute('WEIGHTS_0', null);
    }
    node.setSkin(null);
  }
  // GLTFLoader names a three object after its node, cleaned by PropertyBinding.sanitizeNodeName; these names pass it
  // unchanged, so the game finds every joint by the name written here.
  const names = jointNodes.map((joint) => joint.getName());
  for (const name of names) if (!/^[\w-]+$/.test(name)) throw new Error(`joint name ${name} would be renamed on load`);
  if (new Set(names).size !== names.length) throw new Error('joint names are not unique');
  const scene = root.getDefaultScene() ?? root.listScenes()[0];
  if (!scene) throw new Error('no scene');
  scene.setExtras({ ...scene.getExtras(), [VISITOR_JOINTS_EXTRA]: names });
  for (const skin of root.listSkins()) skin.dispose();
  // An animation's channels and samplers outlive it unless disposed too, and keep their keyframe accessors and joint
  // nodes from being pruned.
  for (const a of root.listAnimations()) {
    if (keep.includes(a.getName())) continue;
    for (const channel of a.listChannels()) channel.dispose();
    for (const sampler of a.listSamplers()) sampler.dispose();
    a.dispose();
  }
}

function recolor(doc: Document, colors: Readonly<Record<string, string>>): void {
  for (const m of doc.getRoot().listMaterials()) {
    const hex = colors[m.getName()];
    const [r, g, b] = m.getBaseColorFactor();
    if (hex) {
      // glTF colour factors are linear; three converts the sRGB hex to its linear working colour space.
      const c = new Color(hex);
      m.setBaseColorFactor([c.r, c.g, c.b, 1]);
    } else {
      // The game draws every prop with one opaque material (mergedProp), so the fountain's half-transparent water is
      // made opaque here too, and the file shows what the game shows.
      m.setBaseColorFactor([r, g, b, 1]);
    }
    m.setAlphaMode('OPAQUE');
    // Once lit, the kit's factors (metallic 1, roughness 1) would leave the props without diffuse light, near black
    // in a scene without an environment map.
    m.setMetallicFactor(0);
    m.setRoughnessFactor(1);
  }
}

// No extension is registered, so reading drops every extension the kits use, KHR_materials_unlit among them (it logs
// "Missing optional extension"): the props are lit by the scene like everything else.
const io = new NodeIO();

async function readPart(part: Part): Promise<Document> {
  const doc = part.pack === 'shape' ? shapeDocument(part.file) : await io.read(join(PACK_DIRS[part.pack], `${part.file}.glb`));
  if (part.pose) bakePose(doc, part.pose, VISITOR_CLIPS);
  await bakeColormap(doc);
  recolor(doc, { ...FOLIAGE_COLORS, ...part.colors });
  return doc;
}

/**
 * The prop as one document. A single part that stays in place (no offset, turn or scale) is its file as is; several
 * parts are merged, each part's scene under a node carrying its offset, turn and scale.
 */
async function buildProp(kind: string): Promise<Document> {
  const parts = partsOf(kind);
  const [only] = parts;
  if (parts.length === 1 && only && !only.at && !only.rotY && !only.scale) {
    const doc = await readPart(only);
    await doc.transform(prune(), dedup());
    return doc;
  }
  const doc = new Document();
  doc.createBuffer();
  const scene = doc.createScene(kind);
  for (const part of parts) {
    const source = await readPart(part);
    const sourceScene = source.getRoot().listScenes()[0];
    if (!sourceScene) throw new Error(`${part.file}: no scene`);
    const copied = mergeDocuments(doc, source).get(sourceScene);
    if (!(copied instanceof Scene)) throw new Error(`${part.file}: scene not merged`);
    const rotY = part.rotY ?? 0;
    const holder = doc
      .createNode(part.file)
      .setTranslation(part.at ?? [0, 0, 0])
      .setRotation([0, Math.sin(rotY / 2), 0, Math.cos(rotY / 2)])
      .setScale(typeof part.scale === 'object' ? [...part.scale] : [part.scale ?? 1, part.scale ?? 1, part.scale ?? 1]);
    for (const child of copied.listChildren()) holder.addChild(child);
    scene.addChild(holder);
    copied.dispose();
  }
  doc.getRoot().setDefaultScene(scene);
  await doc.transform(unpartition(), prune(), dedup());
  return doc;
}

const kinds = Object.keys(PROPS).sort();
for (const kind of kinds) {
  if (PROPS[kind]?.url !== `/props/${kind}.glb`) throw new Error(`${kind}: PROPS url must be /props/${kind}.glb`);
}
mkdirSync(PROPS_DIR, { recursive: true });
for (const file of readdirSync(PROPS_DIR)) {
  if (file.endsWith('.glb') && !kinds.includes(file.slice(0, -'.glb'.length))) {
    rmSync(join(PROPS_DIR, file));
    console.log(`${file}: no longer used, deleted`);
  }
}
// Naming kinds on the command line builds only those.
const wanted = process.argv.slice(2);
for (const kind of wanted.length > 0 ? kinds.filter((k) => wanted.includes(k)) : kinds) {
  const doc = await buildProp(kind);
  const out = join(PROPS_DIR, `${kind}.glb`);
  const glb = await io.writeBinary(doc);
  writeFileSync(out, glb);
  // Measured as the game loads it (props.test.ts measures the same way).
  const gltf = await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength) as ArrayBuffer, '');
  const raw = measureProp(gltf.scene);
  const n = (v: number) => v.toFixed(3);
  console.log(`${kind}: ${Math.round(statSync(out).size / 1024)} KiB, ${doc.getRoot().listMaterials().length} materials`);
  console.log(`  ${kind}: prop('/props/${kind}.glb', ${n(raw.rawRadius)}, ${n(raw.rawHeight)}, <scale>),`);
}

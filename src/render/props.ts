export interface PropDef {
  url: string;
  /** Radius of the prop's foot around its origin, in glTF units (measureProp, src/render/propGeometry.ts). */
  rawRadius: number;
  /**
   * Height above the ground in glTF units. In every kit y = 0 is the ground (a Nature Kit base reaches a little below
   * it), so a prop stands with its origin on the ground.
   */
  rawHeight: number;
  /** Base uniform scale in the game (1 tile = 1 unit); habitatProps varies it per placed prop. */
  scale: number;
}

/**
 * The raw numbers are the ones `pnpm import-props` prints (tools/models/import-props.ts). A habitat prop stands
 * in the outer band of the habitat that no animal origin enters (habitatProps), so its foot radius at the largest
 * scale habitatProps gives fits half that band (habitatProps.test.ts). Most kinds are scaled close to that limit; the
 * trees, whose foot is the trunk, are scaled to stand about as tall as the larger animals. A shop, decoration or
 * building model (objectProps.ts) is scaled to fit its footprint, a scenery model (sceneryLayout.ts) to look right
 * beside the zoo, a visitor figure (VISITOR_PROPS) to about half a tile tall.
 */
function prop(url: string, rawRadius: number, rawHeight: number, scale: number): PropDef {
  return { url, rawRadius, rawHeight, scale };
}

/**
 * Key = prop kind (HABITAT_PROPS, src/render/habitatProps.ts; objectProps.ts; sceneryLayout.ts; VISITOR_PROPS): the Nature
 * Kit or Fantasy Town file name, a recoloured copy's name (PROP_VARIANTS), a model put together from several files
 * (COMPOSITES) or a visitor figure `visitor-<name>`, the Mini Characters file `character-<name>` (VISITOR_PREFIX; all
 * three in tools/models/import-props.ts). Nothing is preloaded.
 */
export const PROPS: Record<string, PropDef> = {
  'breeding-centre': prop('/props/breeding-centre.glb', 1.118, 2.112, 0.9),
  'food-store': prop('/props/food-store.glb', 1.118, 1.571, 0.9),
  'water-tower': prop('/props/water-tower.glb', 0.686, 3.56, 0.9),
  cactus_short: prop('/props/cactus_short.glb', 0.182, 0.483, 0.7),
  cactus_tall: prop('/props/cactus_tall.glb', 0.212, 0.7, 0.6),
  'fries-cart': prop('/props/fries-cart.glb', 0.767, 1.615, 0.66),
  crops_bambooStageB: prop('/props/crops_bambooStageB.glb', 0.212, 0.84, 0.6),
  crops_wheatStageB: prop('/props/crops_wheatStageB.glb', 0.307, 0.485, 0.42),
  'drink-stand': prop('/props/drink-stand.glb', 0.663, 1.556, 0.9),
  'entrance-gate': prop('/props/entrance-gate.glb', 0.539, 0.6, 1),
  'flower-bed': prop('/props/flower-bed.glb', 0.354, 0.242, 1.3),
  flower_purpleA: prop('/props/flower_purpleA.glb', 0.105, 0.192, 1.2),
  flower_redA: prop('/props/flower_redA.glb', 0.105, 0.242, 1.2),
  flower_yellowA: prop('/props/flower_yellowA.glb', 0.105, 0.142, 1.2),
  'fountain-round': prop('/props/fountain-round.glb', 1, 0.28, 0.46),
  grass: prop('/props/grass.glb', 0.24, 0.204, 0.54),
  bin: prop('/props/bin.glb', 0.162, 0.218, 1.6),
  restaurant: prop('/props/restaurant.glb', 1.118, 1.641, 0.9),
  'gift-shop': prop('/props/gift-shop.glb', 1.118, 1.571, 0.9),
  'popcorn-stand': prop('/props/popcorn-stand.glb', 0.686, 2.532, 0.75),
  cafe: prop('/props/cafe.glb', 1.383, 1.763, 0.9),
  'ice-cream-cart': prop('/props/ice-cream-cart.glb', 0.740, 2.361, 0.72),
  bakery: prop('/props/bakery.glb', 1.118, 2.625, 0.9),
  'balloon-stand': prop('/props/balloon-stand.glb', 0.707, 1.000, 0.9),
  pizzeria: prop('/props/pizzeria.glb', 1.248, 2.120, 0.9),
  'cotton-candy-stand': prop('/props/cotton-candy-stand.glb', 0.516, 0.608, 1.15),
  'toy-store': prop('/props/toy-store.glb', 1.118, 2.000, 0.9),
  'photo-booth': prop('/props/photo-booth.glb', 0.707, 1.126, 0.9),
  bookshop: prop('/props/bookshop.glb', 1.248, 1.626, 0.9),
  'hot-dog-stand': prop('/props/hot-dog-stand.glb', 0.686, 1.529, 0.9),
  'safari-shop': prop('/props/safari-shop.glb', 1.367, 1.626, 0.9),
  'coffee-kiosk': prop('/props/coffee-kiosk.glb', 0.707, 1.770, 0.9),
  'ice-cream-parlour': prop('/props/ice-cream-parlour.glb', 1.301, 2.462, 0.9),
  'tree-group': prop('/props/tree-group.glb', 0.746, 1.658, 1),
  statue: prop('/props/statue.glb', 0.283, 1.3, 1.6),
  pond: prop('/props/pond.glb', 2.121, 0.28, 1),
  lantern: prop('/props/lantern.glb', 0.113, 1.556, 0.7),
  lily_large: prop('/props/lily_large.glb', 0.157, 0.048, 0.8),
  'main-building': prop('/props/main-building.glb', 1.118, 1.571, 0.9),
  'main-building-2': prop('/props/main-building-2.glb', 1.803, 2.676, 0.9),
  'main-building-3': prop('/props/main-building-3.glb', 5.099, 4, 0.9),
  'main-building-4': prop('/props/main-building-4.glb', 5.695, 5, 0.9),
  mushroom_redGroup: prop('/props/mushroom_redGroup.glb', 0.169, 0.2, 0.75),
  mushroom_redTall: prop('/props/mushroom_redTall.glb', 0.075, 0.2, 1.6),
  plant_bush: prop('/props/plant_bush.glb', 0.198, 0.194, 0.65),
  plant_bushDetailed: prop('/props/plant_bushDetailed.glb', 0.302, 0.31, 1.3),
  plant_bushLarge: prop('/props/plant_bushLarge.glb', 0.187, 0.193, 2.2),
  plant_bushLargeTriangle: prop('/props/plant_bushLargeTriangle.glb', 0.254, 0.119, 0.5),
  plant_bushSmall: prop('/props/plant_bushSmall.glb', 0.191, 0.157, 0.68),
  plant_flatTall: prop('/props/plant_flatTall.glb', 0.136, 0.234, 0.95),
  rock_largeA: prop('/props/rock_largeA.glb', 0.589, 0.21, 0.8),
  rock_largeC: prop('/props/rock_largeC.glb', 0.605, 0.271, 0.9),
  rock_tallC: prop('/props/rock_tallC.glb', 0.274, 0.733, 0.47),
  rock_tallF: prop('/props/rock_tallF.glb', 0.256, 0.524, 0.5),
  rock_tallG: prop('/props/rock_tallG.glb', 0.245, 0.733, 0.53),
  rock_tallI: prop('/props/rock_tallI.glb', 0.266, 0.762, 0.48),
  'stall-bench': prop('/props/stall-bench.glb', 0.482, 0.226, 0.9),
  'stall-green': prop('/props/stall-green.glb', 0.515, 1.237, 0.9),
  'stall-red': prop('/props/stall-red.glb', 0.515, 1.237, 0.9),
  stone_tallC: prop('/props/stone_tallC.glb', 0.274, 0.733, 0.47),
  stone_tallE: prop('/props/stone_tallE.glb', 0.263, 0.394, 0.49),
  stone_tallF_sand: prop('/props/stone_tallF_sand.glb', 0.256, 0.524, 0.5),
  stone_tallG_sand: prop('/props/stone_tallG_sand.glb', 0.245, 0.733, 0.53),
  stone_tallI: prop('/props/stone_tallI.glb', 0.266, 0.762, 0.48),
  stump_oldTall: prop('/props/stump_oldTall.glb', 0.198, 0.616, 0.65),
  tree_default: prop('/props/tree_default.glb', 0.147, 1.658, 0.9),
  tree_default_dark: prop('/props/tree_default_dark.glb', 0.147, 1.658, 0.6),
  tree_oak: prop('/props/tree_oak.glb', 0.207, 1.176, 0.9),
  tree_oak_dark: prop('/props/tree_oak_dark.glb', 0.207, 1.176, 1),
  tree_palmDetailedTall: prop('/props/tree_palmDetailedTall.glb', 0.12, 1.373, 0.65),
  tree_pineRoundA: prop('/props/tree_pineRoundA.glb', 0.356, 1.316, 0.9),
  tree_pineTallA: prop('/props/tree_pineTallA.glb', 0.066, 1.48, 0.65),
  tree_plateau: prop('/props/tree_plateau.glb', 0.092, 1.199, 1),
  tree_thin_dark: prop('/props/tree_thin_dark.glb', 0.05, 1.44, 0.6),
  'hedge-row': prop('/props/hedge-row.glb', 0.539, 0.600, 1),
  'purple-flowers': prop('/props/purple-flowers.glb', 0.475, 0.250, 0.98),
  'mushroom-ring': prop('/props/mushroom-ring.glb', 0.515, 0.401, 0.95),
  'old-stump': prop('/props/old-stump.glb', 0.592, 0.313, 0.84),
  'potted-plant': prop('/props/potted-plant.glb', 0.366, 0.638, 0.98),
  'log-pile': prop('/props/log-pile.glb', 0.604, 0.385, 0.98),
  'hedge-arch': prop('/props/hedge-arch.glb', 0.539, 0.600, 1),
  'camp-tent': prop('/props/camp-tent.glb', 1.102, 0.894, 0.85),
  campfire: prop('/props/campfire.glb', 0.372, 0.431, 0.98),
  'yellow-flowers': prop('/props/yellow-flowers.glb', 0.475, 0.185, 0.98),
  'palm-tree': prop('/props/palm-tree.glb', 0.330, 1.373, 0.98),
  'cactus-garden': prop('/props/cactus-garden.glb', 1.204, 1.100, 0.88),
  'pumpkin-patch': prop('/props/pumpkin-patch.glb', 1.248, 0.474, 0.94),
  sandstone: prop('/props/sandstone.glb', 1.108, 1.419, 0.92),
  'autumn-tree': prop('/props/autumn-tree.glb', 0.089, 1.282, 1.05),
  windmill: prop('/props/windmill.glb', 1.972, 3.520, 0.88),
  canoes: prop('/props/canoes.glb', 0.997, 0.439, 0.98),
  obelisk: prop('/props/obelisk.glb', 1.182, 2.431, 0.98),
  'snowy-pine': prop('/props/snowy-pine.glb', 0.519, 1.572, 0.96),
  'palm-grove': prop('/props/palm-grove.glb', 1.050, 1.717, 0.79),
  'snowy-grove': prop('/props/snowy-grove.glb', 1.004, 2.166, 0.98),
  ruins: prop('/props/ruins.glb', 1.840, 1.900, 0.98),
  watermill: prop('/props/watermill.glb', 2.121, 2.112, 0.98),
  'animal-pool': prop('/props/animal-pool.glb', 1.183, 0.28, 0.35),
  'climbing-frame': prop('/props/climbing-frame.glb', 0.898, 0.887, 0.46),
  'animal-shelter': prop('/props/animal-shelter.glb', 0.615, 2.021, 0.65),
  'birthday-cake': prop('/props/birthday-cake.glb', 0.500, 0.700, 1),
  'heart-gate': prop('/props/heart-gate.glb', 0.509, 1.107, 0.96),
  'rose-bed': prop('/props/rose-bed.glb', 0.495, 0.735, 0.95),
  'egg-nest': prop('/props/egg-nest.glb', 0.566, 0.607, 0.81),
  'egg-tree': prop('/props/egg-tree.glb', 0.477, 1.235, 1),
  'jack-o-lantern': prop('/props/jack-o-lantern.glb', 0.600, 0.661, 0.78),
  'ghost-tree': prop('/props/ghost-tree.glb', 0.535, 1.512, 0.9),
  'christmas-tree': prop('/props/christmas-tree.glb', 0.923, 2.440, 1.05),
  snowman: prop('/props/snowman.glb', 0.310, 1.250, 1.1),
  'garland-valentine': prop('/props/garland-valentine.glb', 0.835, 1.484, 1),
  'garland-easter': prop('/props/garland-easter.glb', 0.835, 1.484, 1),
  'garland-halloween': prop('/props/garland-halloween.glb', 0.835, 1.484, 1),
  'garland-christmas': prop('/props/garland-christmas.glb', 0.835, 1.484, 1),
  'food-fish': prop('/props/food-fish.glb', 0.311, 0.322, 0.5),
  'food-meat': prop('/props/food-meat.glb', 0.325, 0.064, 0.5),
  'food-ribs': prop('/props/food-ribs.glb', 0.308, 0.060, 0.5),
  'food-apple': prop('/props/food-apple.glb', 0.098, 0.191, 0.85),
  'food-orange': prop('/props/food-orange.glb', 0.085, 0.167, 0.9),
  'food-banana': prop('/props/food-banana.glb', 0.316, 0.196, 0.55),
  'visitor-female-a': prop('/props/visitor-female-a.glb', 0.440, 0.776, 0.6),
  'visitor-female-c': prop('/props/visitor-female-c.glb', 0.332, 0.776, 0.6),
  'visitor-male-b': prop('/props/visitor-male-b.glb', 0.332, 0.661, 0.6),
  'visitor-male-e': prop('/props/visitor-male-e.glb', 0.332, 0.676, 0.6),
};

/**
 * The visitor figures (Visitors.tsx), Mini Characters people posed standing by the import (VISITOR_PREFIX,
 * tools/models/import-props.ts). Their scale makes them a little under half a tile tall (0.40 to 0.47 units).
 */
export const VISITOR_PROPS: readonly string[] = ['visitor-female-a', 'visitor-female-c', 'visitor-male-b', 'visitor-male-e'];

/** Figures of kind `kind` drawn when `count` visitors are (visitor i is kind i % kinds). */
export function kindCount(count: number, kind: number, kinds = VISITOR_PROPS.length): number {
  return Math.max(0, Math.ceil((count - kind) / kinds));
}

/** The PROPS row of a kind; throws on a kind without one (props.test.ts checks every kind the game uses has one). */
export function propDef(kind: string): PropDef {
  const def = PROPS[kind];
  if (!def) throw new Error(`No prop ${kind}`);
  return def;
}

/** Height of a prop kind's model at its base scale, in world units; 0 for no kind (a path or a habitat). */
export function propHeight(kind: string | undefined): number {
  if (kind === undefined) return 0;
  const def = propDef(kind);
  return def.rawHeight * def.scale;
}

/**
 * Props at least this tall (world units, at their base scale) cast shadows: the trees, the bamboo, the shops, the
 * buildings, the entrance gate and the lantern. Each casting
 * kind costs a draw call in the shadow pass, and the rocks and bushes below it read well without one.
 */
export const PROP_SHADOW_MIN_HEIGHT = 0.5;

export function castsShadow(def: PropDef): boolean {
  return def.rawHeight * def.scale >= PROP_SHADOW_MIN_HEIGHT;
}

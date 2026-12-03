export interface PropDef {
  url: string;
  /** Radius of the prop's foot around its origin, in glTF units (measureProp, src/render/propGeometry.ts). */
  rawRadius: number;
  /**
   * Height above the ground in glTF units. In the Nature Kit y = 0 is the ground and every base reaches a little
   * below it, so a prop stands with its origin on the ground.
   */
  rawHeight: number;
  /** Base uniform scale in the game (1 tile = 1 unit); habitatProps varies it per placed prop. */
  scale: number;
}

/**
 * The raw numbers are the ones `pnpm import-props` prints (tools/models/import-props.ts). A habitat prop stands
 * in the outer band of the habitat that no animal origin enters (habitatProps), so its foot radius at the largest
 * scale habitatProps gives fits half that band (habitatProps.test.ts). Most kinds are scaled close to that limit; the
 * trees, whose foot is the trunk, are scaled to stand about as tall as the larger animals.
 */
function prop(url: string, rawRadius: number, rawHeight: number, scale: number): PropDef {
  return { url, rawRadius, rawHeight, scale };
}

/**
 * Key = prop kind (HABITAT_PROPS, src/render/habitatProps.ts): the Nature Kit file name, or a recoloured copy's name
 * (PROP_VARIANTS, tools/models/import-props.ts). Nothing is preloaded.
 */
export const PROPS: Record<string, PropDef> = {
  cactus_short: prop('/props/cactus_short.glb', 0.182, 0.483, 0.7),
  cactus_tall: prop('/props/cactus_tall.glb', 0.212, 0.7, 0.6),
  crops_bambooStageB: prop('/props/crops_bambooStageB.glb', 0.212, 0.84, 0.6),
  crops_wheatStageB: prop('/props/crops_wheatStageB.glb', 0.307, 0.485, 0.42),
  flower_purpleA: prop('/props/flower_purpleA.glb', 0.105, 0.192, 1.2),
  flower_redA: prop('/props/flower_redA.glb', 0.105, 0.242, 1.2),
  flower_yellowA: prop('/props/flower_yellowA.glb', 0.105, 0.142, 1.2),
  grass: prop('/props/grass.glb', 0.24, 0.204, 0.54),
  lily_large: prop('/props/lily_large.glb', 0.157, 0.048, 0.8),
  mushroom_redGroup: prop('/props/mushroom_redGroup.glb', 0.169, 0.2, 0.75),
  mushroom_redTall: prop('/props/mushroom_redTall.glb', 0.075, 0.2, 1.6),
  plant_bush: prop('/props/plant_bush.glb', 0.198, 0.194, 0.65),
  plant_bushLargeTriangle: prop('/props/plant_bushLargeTriangle.glb', 0.254, 0.119, 0.5),
  plant_bushSmall: prop('/props/plant_bushSmall.glb', 0.191, 0.157, 0.68),
  plant_flatTall: prop('/props/plant_flatTall.glb', 0.136, 0.234, 0.95),
  rock_tallC: prop('/props/rock_tallC.glb', 0.274, 0.733, 0.47),
  rock_tallF: prop('/props/rock_tallF.glb', 0.256, 0.524, 0.5),
  rock_tallG: prop('/props/rock_tallG.glb', 0.245, 0.733, 0.53),
  rock_tallI: prop('/props/rock_tallI.glb', 0.266, 0.762, 0.48),
  stone_tallC: prop('/props/stone_tallC.glb', 0.274, 0.733, 0.47),
  stone_tallE: prop('/props/stone_tallE.glb', 0.263, 0.394, 0.49),
  stone_tallF_sand: prop('/props/stone_tallF_sand.glb', 0.256, 0.524, 0.5),
  stone_tallG_sand: prop('/props/stone_tallG_sand.glb', 0.245, 0.733, 0.53),
  stone_tallI: prop('/props/stone_tallI.glb', 0.266, 0.762, 0.48),
  stump_oldTall: prop('/props/stump_oldTall.glb', 0.198, 0.616, 0.65),
  tree_default_dark: prop('/props/tree_default_dark.glb', 0.147, 1.658, 0.6),
  tree_palmDetailedTall: prop('/props/tree_palmDetailedTall.glb', 0.12, 1.373, 0.65),
  tree_pineTallA: prop('/props/tree_pineTallA.glb', 0.066, 1.48, 0.65),
  tree_plateau: prop('/props/tree_plateau.glb', 0.092, 1.199, 1),
  tree_thin_dark: prop('/props/tree_thin_dark.glb', 0.05, 1.44, 0.6),
};

/**
 * Props at least this tall (world units, at their base scale) cast shadows: the trees and the bamboo. Each casting
 * kind costs a draw call in the shadow pass, and the rocks and bushes below it read well without one.
 */
export const PROP_SHADOW_MIN_HEIGHT = 0.5;

export function castsShadow(def: PropDef): boolean {
  return def.rawHeight * def.scale >= PROP_SHADOW_MIN_HEIGHT;
}

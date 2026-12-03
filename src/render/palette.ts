/** Colors of the scene drawn in code (the models bring their own; the import recolors the foliage to these greens). */
export const PALETTE = {
  /**
   * The grid tiles, multiplied by the grass texture (groundTextures), whose mean is 0.842 in linear color: together
   * they come out as the meadow's green (groundTextures.test.ts checks both).
   */
  grass: '#a3ce75',
  /**
   * The meadow outside the grid (Scenery) and the hemisphere light's bounce from below (Scene). The grid comes out the
   * same green (grass); its grass pattern and faint tile edges set it apart.
   */
  meadow: '#97bf6c',
  /** The low hills of the scenery. */
  hill: '#7fae58',
  /** The fog color (Scene, fog.ts) and the haze at the bottom of the sky gradient, into which the far meadow fades. */
  haze: '#dfe9dc',
  /** The top of the sky gradient behind the scene (Scene). */
  sky: '#a9d3ee',
  /** Non-playable ground around the grid edge (apron in front of the entrance and main building). */
  apron: '#d9c9a3',
  /** Path tiles, multiplied by the cobble texture (groundTextures). */
  path: '#e8d5a6',
  /** The curb along a path's edge (pathCurbs). */
  curb: '#b9a27a',
  fence: '#8b6a4a',
  wood: '#a47c55',
  wall: '#f1e3c8',
  leaf: '#5e9a4b',
  /** Darker foliage: the dark Nature Kit leaves of the habitat props (forest and swamp trees, lily pads) become it. */
  leafDark: '#477d42',
  bush: '#6fae55',
  /** Water strips of the habitats (habitatWater): teal in the swamp, so it stands out on the olive ground, cold blue in the arctic habitat. */
  swampWater: '#3f8a93',
  arcticWater: '#7fb6d6',
  /** Desert rocks (the recoloured `_sand` habitat props). */
  sandstone: '#d29a5c',
  sandstoneLight: '#ecc48c',
  notConnected: '#e0483e',
  ghostOk: '#4caf50',
  ghostBad: '#e53935',
  visitorSkin: '#f0c9a0',
} as const;

/** Shirt colors of the visitor figures, assigned round-robin. */
export const VISITOR_SHIRTS: readonly string[] = ['#e57373', '#64b5f6', '#ffd54f', '#81c784', '#ba68c8', '#ff8a65'];

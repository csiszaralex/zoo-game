/** Placeholder colors of the dev scene (soft, warm). The real art replaces them later. */
export const PALETTE = {
  background: '#f4ead5',
  grassA: '#a8c97f',
  grassB: '#9fc176',
  /** Non-playable ground around the grid edge (apron in front of the entrance and main building). */
  apron: '#d9c9a3',
  path: '#e3cf9f',
  fence: '#8b6a4a',
  wood: '#a47c55',
  roof: '#c9604a',
  wall: '#f1e3c8',
  mainWall: '#f6dcb0',
  mainRoof: '#b5523f',
  rock: '#9b958c',
  leaf: '#5e9a4b',
  /** Darker foliage: the dark Nature Kit leaves of the habitat props (forest and swamp trees, lily pads) become it. */
  leafDark: '#477d42',
  bush: '#6fae55',
  trunk: '#7a5636',
  gate: '#7b5a3c',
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

/** Shop wall colors by ShopDef.id, so the placeholder boxes can be told apart; unknown ids use PALETTE.wall. */
export const SHOP_COLORS: Readonly<Record<string, string>> = {
  feedingStation: '#e8c07a',
  toyBooth: '#9cc3e0',
  friesBooth: '#f2d16b',
  drinkStand: '#b9d98a',
};

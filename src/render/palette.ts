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
  bush: '#6fae55',
  trunk: '#7a5636',
  gate: '#7b5a3c',
  notConnected: '#e0483e',
  ghostOk: '#4caf50',
  ghostBad: '#e53935',
} as const;

/** Shop wall colors by ShopDef.id, so the placeholder boxes can be told apart; unknown ids use PALETTE.wall. */
export const SHOP_COLORS: Readonly<Record<string, string>> = {
  feedingStation: '#e8c07a',
  toyBooth: '#9cc3e0',
  friesBooth: '#f2d16b',
  drinkStand: '#b9d98a',
};

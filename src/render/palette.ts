import type { PathTypeId } from '../data';

/** Colors of the scene drawn in code (the models bring their own; the import recolors the foliage to these greens). */
export const PALETTE = {
  /**
   * The grid tiles, multiplied by the grass texture (groundTextures), whose mean is 0.842 in linear color: together
   * they come out as the meadow's green (groundTextures.test.ts checks both).
   */
  grass: '#a3ce75',
  /**
   * The ground around the grid out to the forest (groundShade, forestGeometry): beside the road and the parking lot and
   * up to MEADOW_DEPTH into the forest, and the apron plane (Ground) that lies over it in front of the entrance. Also
   * the hemisphere light's bounce from below by day (dayTime).
   * The grid comes out the same green (grass); its grass pattern and faint tile edges set it apart.
   */
  meadow: '#97bf6c',
  /**
   * The dark ground deep under the forest canopy (groundShade, forestGeometry), seen in the gaps between the crowns, and
   * the canvas behind the scene (Scene).
   */
  forestFloor: '#2c4a27',
  /** The ground some way into the forest (groundShade): a light green just darker than the meadow, before the dark floor. */
  forestEdge: '#7fa862',
  /** The darkest crown green of the forest canopy in summer (SEASON_LOOKS; the others are leafDark, leaf and bush). */
  canopyDeep: '#3b6b36',
  /** The fog color by day (dayTime, fog.ts): the farthest forest fades a little toward it. */
  haze: '#dfe9dc',
  /** The entrance road and the parking lot (entranceGeometry): light grey concrete. */
  concrete: '#c9c8c2',
  /** The curbs along the road and around the parking lot. */
  roadCurb: '#a9a8a2',
  /** The painted stall lines of the parking lot. */
  parkingLine: '#f4f4ef',
  /** The paints of the parked cars (entranceLayout CAR_COLORS). */
  carRed: '#c8463c',
  carBlue: '#3f6fb0',
  carYellow: '#e0b43c',
  carWhite: '#e9e9e4',
  carGreen: '#4f8a5a',
  /** A car's cabin windows and its tyres. */
  carGlass: '#3d4f5c',
  tyre: '#2a2a2a',
  /** The tinted Fantasy Town roofs of the shop props (tools/models/import-props.ts roofTint): the cafe, the safari shop, the ice cream parlour. */
  roofBlue: '#3f6fb0',
  roofGreen: '#4f8a5a',
  roofSlate: '#3d4f5c',
  /** Path tiles, multiplied by the cobble texture (groundTextures): dirt, and the dearer path types (PATH_COLORS). */
  path: '#e8d5a6',
  pathGravel: '#d4cfc4',
  pathStone: '#b4bcc4',
  pathFancy: '#cf8f72',
  /** The pieces of trash on a path tile (Trash): paper, a can, a bottle; and the pulsing mark over a full bin. */
  trashPaper: '#f4f1e8',
  trashCan: '#d8473a',
  trashBottle: '#4f8fd6',
  binFull: '#e5533d',
  /** The curb along a path's edge (pathCurbs). */
  curb: '#b9a27a',
  /** The golden statues (TrophyView), and the glow that keeps their shaded side golden. */
  gold: '#ffc02e',
  goldGlow: '#3d2600',
  /** The heaps on the feeding trays (FoodPiles). */
  hay: '#b9cf52',
  grain: '#e3b23c',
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
  /** The brook of its area (Landscape) and its sandy banks. */
  brookWater: '#6db9d3',
  brookBank: '#cdbb8a',
  /** Desert rocks (the recoloured `_sand` habitat props). */
  sandstone: '#d29a5c',
  sandstoneLight: '#ecc48c',
  notConnected: '#e0483e',
  ghostOk: '#4caf50',
  ghostBad: '#e53935',
  /** The cross over a red footprint (CrossMark). */
  cross: '#ffffff',
  /** The pulsing box over an object the UI points at (ObjectHighlight). */
  highlight: '#ffb300',
  /** The coin over a building with coins to collect (CoinMarkers). */
  coin: '#ffc83d',
  /** The arrow of the first steps (FirstStepMarker). */
  stepArrow: '#ff9d00',
  /** The highlight of what a demolish click would sell. */
  demolish: '#e53935',
  /** The care effects over an animal (CareEffects): its hearts and its sparkles. */
  heart: '#ff5a8a',
  sparkle: '#ffb300',
  /** The daylight (dayTime): the hemisphere light's warm sky color from above, and the directional light's warm white. */
  skyLight: '#fff6e5',
  sunlight: '#fff1dc',
  /** The night (dayTime): the sky's light, its bounce from the ground, the moon and the fog; bluish, but bright enough to play in. */
  nightSky: '#b4bfe6',
  nightGround: '#7d9399',
  moonlight: '#c6d0fb',
  nightHaze: '#7282a6',
  /** The light of the lamps after dark (LampLights). */
  lampGlow: '#ff9c48',
} as const;

/** The colour of each path type's tiles. */
export const PATH_COLORS: Readonly<Record<PathTypeId, string>> = {
  dirt: PALETTE.path,
  gravel: PALETTE.pathGravel,
  stone: PALETTE.pathStone,
  fancy: PALETTE.pathFancy,
};

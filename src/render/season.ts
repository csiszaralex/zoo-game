import { Color } from 'three';
import { PALETTE } from './palette';

// The season of the land around the zoo (render only: nothing in the game depends on it). It follows the calendar of the
// player's device (seasonSetting), so it is not saved.

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = (typeof SEASONS)[number];

/** The season of the month `at` falls in, on the player's calendar: spring from March, then a new one every three months. */
export function seasonAt(at: number): Season {
  return SEASONS[Math.floor(((new Date(at).getMonth() + 10) % 12) / 3)]!;
}

/** A colour and how often it is picked relative to the others of its list. */
export interface Shade {
  color: string;
  weight: number;
}

/** How a season dresses a prop model (mergedProp); evergreens and trunks keep their own colours. */
export interface PropLook {
  /** Leaf colour by prop kind. */
  leaves: Readonly<Record<string, string>>;
  /** Colour of the bushes and of the grass on the rocks; their own without one. */
  grass?: string;
  /** Snow lies on every face that looks up. */
  snow: boolean;
}

/** The colours of the land around the zoo in a season. */
export interface SeasonLook extends PropLook {
  /** The ground, from the open meadow to deep under the canopy (groundShade). */
  meadow: string;
  forestEdge: string;
  forestFloor: string;
  /** How much brighter than its colour the ground is lit: the warm light turns even white snow grey. */
  groundLight: number;
  /** The crowns of the canopy (forestLayout). */
  crowns: readonly Shade[];
  /** Whether wild flowers grow in the meadow (meadowFlowers). */
  flowers: boolean;
}

/** The snow on the ground, the crowns and the props. */
export const SNOW = '#f1f6f9';

export const SEASON_LOOKS: Readonly<Record<Season, SeasonLook>> = {
  spring: {
    meadow: '#9fcb6c',
    forestEdge: '#8bbb66',
    forestFloor: '#35572c',
    groundLight: 1,
    crowns: [
      { color: '#4f8a43', weight: 3 },
      { color: '#6ba653', weight: 3 },
      { color: '#8cc066', weight: 2 },
      { color: '#efb4c8', weight: 0.7 },
    ],
    leaves: { tree_default: '#f0b3c8', tree_default_dark: '#e79db8', tree_oak_dark: '#7db55a' },
    grass: '#82bf5e',
    snow: false,
    flowers: true,
  },
  summer: {
    meadow: PALETTE.meadow,
    forestEdge: PALETTE.forestEdge,
    forestFloor: PALETTE.forestFloor,
    groundLight: 1,
    // The darker ones dominate, as in a forest seen from above.
    crowns: [
      { color: PALETTE.canopyDeep, weight: 3 },
      { color: PALETTE.leafDark, weight: 3 },
      { color: PALETTE.leaf, weight: 2 },
      { color: PALETTE.bush, weight: 1 },
    ],
    leaves: {},
    snow: false,
    flowers: false,
  },
  autumn: {
    meadow: '#aeb96a',
    forestEdge: '#a89a55',
    forestFloor: '#4d3d22',
    groundLight: 1,
    crowns: [
      { color: '#c8702c', weight: 3 },
      { color: '#d99a35', weight: 3 },
      { color: '#a9482b', weight: 2 },
      { color: '#6f8a3e', weight: 2 },
    ],
    leaves: { tree_default: '#e0912f', tree_default_dark: '#c96a2a', tree_oak_dark: '#b04a2b' },
    grass: '#a8a348',
    snow: false,
    flowers: false,
  },
  winter: {
    meadow: '#e2efff',
    forestEdge: '#c3d6e4',
    forestFloor: '#4d6a5c',
    groundLight: 1.45,
    // Under their snow (crownGeometry).
    crowns: [
      { color: SNOW, weight: 3 },
      { color: '#e2ecef', weight: 3 },
      { color: '#d3e1e4', weight: 2 },
    ],
    leaves: { tree_default: '#8d9a78', tree_default_dark: '#7a8a6b', tree_oak_dark: '#7a8a6b' },
    grass: '#8fa585',
    snow: true,
    flowers: false,
  },
};

/** The colour of the open meadow as it is drawn, brightened by the look's groundLight. */
export const meadowColor = (look: SeasonLook): Color => new Color(look.meadow).multiplyScalar(look.groundLight);

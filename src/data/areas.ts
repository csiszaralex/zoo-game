import { GRID_SIZE } from './balance';

// The areas around the plot (GRID_SIZE x GRID_SIZE) the player can buy, one strip on each side but the entrance's.

export const AREA_IDS = ['brook', 'oldForest', 'hilltop'] as const;
export type AreaId = (typeof AREA_IDS)[number];

/** How far an area reaches out from the plot's edge, in tiles; it runs along the whole edge. */
export const AREA_DEPTH = 3;

/**
 * Each area raises the shop tile limit (shopTileLimit) by this many: 14% more shops beside the 14% more habitats an area
 * holds, or the shops' share of the income would fall.
 */
export const AREA_SHOP_TILES = 2;

/**
 * The visitors an area's habitats add, as a share of a full plot's (5 beside 35). The trash per visitor falls by as much
 * (trashIntervalMs), so a larger zoo is no more tidying.
 */
export const AREA_VISITORS = 1 / 7;

/** Side of a landscape feature (AreaDef.landscape), in tiles. */
export const LANDSCAPE_SIZE = 2;

/** A habitat beside a landscape feature attracts this much more (0.1 = +10%), once, however many it stands beside. */
export const LANDSCAPE_BONUS = 0.1;

export interface AreaDef {
  id: AreaId;
  /** The area's tiles: from (x, y), which may be negative, `width` across and `height` down. */
  x: number;
  y: number;
  width: number;
  height: number;
  unlockLevel: number;
  /** Coins; an area cannot be sold again. */
  cost: number;
  /** The top left tiles of its landscape features (the brook's bays, old trees, rocks), LANDSCAPE_SIZE a side: nothing can be built there. */
  landscape: readonly { x: number; y: number }[];
}

/** Every area, in the order they unlock. */
export const ALL_AREAS: readonly AreaDef[] = [
  { id: 'brook', x: -AREA_DEPTH, y: 0, width: AREA_DEPTH, height: GRID_SIZE, unlockLevel: 20, cost: 200_000, landscape: [{ x: -AREA_DEPTH, y: 2 }, { x: -AREA_DEPTH, y: 8 }] },
  { id: 'oldForest', x: GRID_SIZE, y: 0, width: AREA_DEPTH, height: GRID_SIZE, unlockLevel: 30, cost: 500_000, landscape: [{ x: GRID_SIZE + 1, y: 2 }, { x: GRID_SIZE + 1, y: 8 }] },
  { id: 'hilltop', x: 0, y: -AREA_DEPTH, width: GRID_SIZE, height: AREA_DEPTH, unlockLevel: 40, cost: 900_000, landscape: [{ x: 2, y: -AREA_DEPTH }, { x: 8, y: -AREA_DEPTH }] },
];

export function getArea(id: AreaId): AreaDef {
  return ALL_AREAS.find((a) => a.id === id)!;
}

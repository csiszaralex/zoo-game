import { QUARTER, type Part } from './parts';

// The main building's larger stages (MAIN_BUILDING_STAGES, src/render/mainBuilding.ts), put together from Fantasy Town parts on
// 1 x 1 cells. The front is +z, the side the camera sees. Stages 3 and 4 have their origin in the middle of the passage the road
// runs through, stage 2 in the middle of the house.

type Side = 'front' | 'back' | 'left' | 'right';
/** The turn that stands a kit wall, which is on the +x edge of its cell, on each side of it. */
const TURN: Readonly<Record<Side, number>> = { front: -QUARTER, back: QUARTER, left: Math.PI, right: 0 };

const town = (file: string, x: number, y: number, z: number, rotY = 0): Part => ({ pack: 'town', file, at: [x, y, z], rotY });
const on = (side: Side, file: string, x: number, y: number, z: number): Part => town(file, x, y, z, TURN[side]);

/** One storey around the cells `xs` x `zs`: the front wall files cell by cell, one file for the other sides, open where null. */
function storey(xs: readonly number[], zs: readonly number[], y: number, front: readonly (string | null)[], side: string, open: readonly Side[] = []): Part[] {
  const parts: Part[] = [];
  xs.forEach((x, i) => {
    const file = front[i];
    if (file) parts.push(on('front', file, x, y, Math.max(...zs)));
    if (!open.includes('back')) parts.push(on('back', side, x, y, Math.min(...zs)));
  });
  for (const z of zs) {
    if (!open.includes('left')) parts.push(on('left', side, Math.min(...xs), y, z));
    if (!open.includes('right')) parts.push(on('right', side, Math.max(...xs), y, z));
  }
  return parts;
}

/**
 * A roof over cells two deep, its ridge along x; `file` is 'roof' or 'roof-high'. The kit's plain roofs are open at their ends,
 * so the outer cells take its `-left` and `-right` files.
 */
function ridge(xs: readonly number[], y: number, file: string, windows: readonly number[] = []): Part[] {
  const [first, last] = [Math.min(...xs), Math.max(...xs)];
  const end = (x: number, atFirst: string, atLast: string) => (x === last ? `-${atLast}` : x === first ? `-${atFirst}` : '');
  return xs.flatMap((x) => [
    town(file + (windows.includes(x) ? '-window' : end(x, 'left', 'right')), x, y, 0.5, QUARTER),
    town(file + end(x, 'right', 'left'), x, y, -0.5, -QUARTER),
  ]);
}

/** A square tower of one cell: a wall file per storey, a pointed roof, and a banner on the front of storey `banner`. */
function tower(x: number, z: number, walls: readonly string[], banner: number, flag: string): Part[] {
  return [
    ...walls.flatMap((file, y) => (['front', 'back', 'left', 'right'] as const).map((s) => on(s, s === 'front' ? file : 'wall', x, y, z))),
    town('roof-high-point', x, walls.length, z),
    on('front', flag, x, banner, z + 0.12),
  ];
}

/** The stone arch over the passage, two cells wide around x = 0: two halves back to back on the front of the row `z`, or on the back of it. */
function arch(z: number, side: 'front' | 'back'): Part[] {
  const [other, sign] = side === 'front' ? (['back', 1] as const) : (['front', -1] as const);
  return [on(side, 'wall-arch-top-detail', -0.5 * sign, 0, z), on(other, 'wall-arch-top-detail', 0.5 * sign, 0, z + 0.9 * sign)];
}

/** A lantern on either side of the way in. */
const lanterns = (x: number, z: number): Part[] => [town('lantern', -x, 0, z), town('lantern', x, 0, z)];
const FLOWERS = Array.from({ length: 12 }, (_, i) => ['flower_redA', 'flower_yellowA', 'flower_purpleA'][i % 3]!);

const GLASS = 'wall-wood-window-glass';
const SHUTTERS = 'wall-wood-window-shutters';
const CROSS = 'wall-wood-detail-cross';
const STONE_WINDOW = 'wall-window-glass';
const DEPTH = [-0.5, 0.5];

/** From level 10: a two-storey wooden house with a banner on either side of its door. */
const house: readonly Part[] = [
  ...storey([-1, 0, 1], DEPTH, 0, [SHUTTERS, 'wall-wood-door', SHUTTERS], SHUTTERS),
  ...storey([-1, 0, 1], DEPTH, 1, [CROSS, GLASS, CROSS], SHUTTERS),
  ...ridge([-1, 0, 1], 2, 'roof', [0]),
  on('front', 'overhang', 0, 0, 0.86),
  on('front', 'banner-green', -1, 1, 0.62),
  on('front', 'banner-green', 1, 1, 0.62),
  ...lanterns(0.75, 1.35),
];

/** From level 25: a stone and wood hall beside the road, whose upper floor crosses it to a tower on the other side. */
const bridge: readonly Part[] = [
  ...tower(1.5, 0.5, ['wall-window-stone', 'wall', STONE_WINDOW], 1, 'banner-green'),
  ...tower(-1.5, 0.5, ['wall-window-stone', 'wall', STONE_WINDOW], 1, 'banner-green'),
  ...storey([2.5, 3.5, 4.5], DEPTH, 0, [STONE_WINDOW, 'wall-door', STONE_WINDOW], STONE_WINDOW),
  ...storey([2.5, 3.5, 4.5], DEPTH, 1, [GLASS, CROSS, GLASS], SHUTTERS),
  ...ridge([2.5, 3.5, 4.5], 2, 'roof-high', [3.5]),
  ...arch(0.5, 'front'),
  ...storey([-0.5, 0.5], [0.5], 1, [GLASS, GLASS], CROSS, ['left', 'right']),
  town('planks', -0.5, 0.95, 0.5),
  town('planks', 0.5, 0.95, 0.5),
  town('roof-high-gable', -0.5, 2, 0.5),
  town('roof-high-gable', 0.5, 2, 0.5),
  ...lanterns(1.1, 1.45),
];

/** From level 40: a gatehouse across the road, a wing on either side, which everybody comes in under. */
const gatehouse: readonly Part[] = [
  ...[-1.5, 1.5].flatMap((x) => tower(x, 0.7, ['wall-window-stone', STONE_WINDOW, 'wall', STONE_WINDOW], 2, 'banner-green')),
  ...[-1, 1].flatMap((s) => {
    // The first cell stands behind the tower.
    const xs = [1.5 * s, 2.5 * s, 3.5 * s];
    return [
      ...storey(xs, DEPTH, 0, [null, s > 0 ? 'wall-door' : STONE_WINDOW, STONE_WINDOW], STONE_WINDOW),
      ...storey(xs, DEPTH, 1, [null, GLASS, CROSS], SHUTTERS),
      ...ridge(xs, 2, 'roof-high', [2.5 * s]),
    ];
  }),
  ...arch(0.5, 'front'),
  ...arch(-0.5, 'back'),
  ...DEPTH.flatMap((z) => [-0.5, 0.5].map((x) => town('planks', x, 0.95, z))),
  ...storey([-0.5, 0.5], DEPTH, 1, [STONE_WINDOW, STONE_WINDOW], 'wall', ['left', 'right']),
  ...storey([-0.5, 0.5], DEPTH, 2, [GLASS, GLASS], SHUTTERS),
  ...ridge([-0.5, 0.5], 3, 'roof-high'),
  on('front', 'banner-red', -0.5, 1.95, 0.62),
  on('front', 'banner-red', 0.5, 1.95, 0.62),
  ...lanterns(1.1, 1.55),
  // On the lawn in front of the right wing.
  town('fountain-round-detail', 3.1, 0, 3.1),
  ...FLOWERS.map((file, i): Part => {
    const a = (i * 2 * Math.PI) / FLOWERS.length;
    return { pack: 'nature', file, at: [3.1 + 1.2 * Math.sin(a), 0, 3.1 + 1.2 * Math.cos(a)], scale: 1.4 };
  }),
];

export const MAIN_BUILDING_COMPOSITES: Readonly<Record<string, readonly Part[]>> = {
  'main-building-2': house,
  'main-building-3': bridge,
  'main-building-4': gatehouse,
};

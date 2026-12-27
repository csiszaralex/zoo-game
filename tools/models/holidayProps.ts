import type { HolidayId } from '../../src/data';
import { PALETTE } from '../../src/render/palette';
import { QUARTER, type Part } from './parts';
import type { ShapeName } from './shapes';

type At = [number, number, number];

/** Turned toward the camera, which looks from +x, +z. */
const FRONT = QUARTER / 2;
const S = Math.SQRT1_2;
/** The point `right` and `near` of the middle as the camera sees it, `y` high. */
const seen = (right: number, y: number, near: number): At => [(right + near) * S, y, (near - right) * S];

const shape = (file: ShapeName, at: At, scale: Part['scale'], color: string, rotY = 0): Part => ({ pack: 'shape', file, at, scale, rotY, colors: { shape: color } });
const nature = (file: string, at: At, scale: number, rotY = 0, colors?: Part['colors']): Part => ({ pack: 'nature', file, at, scale, rotY, colors });

const RED = '#d8303f';
const PINK = '#f48aa6';
const SNOW = '#f2f8fc';
const COAL = '#2b2d33';
const GOLD = '#ffc928';
const ORANGE = '#ee7a1c';
const GLOW = '#ffe066';
const EGGS = ['#f27ba0', '#63b7e8', '#ffd043', '#9a7be0', '#7ccf72', '#ff9b4a'];
const BAUBLES = [RED, GOLD, '#4b8fe0', '#f2f2f2'];

/** `n` points on a circle of radius `r`, `y` high. */
const around = (n: number, r: number, y: number, start = 0): At[] =>
  Array.from({ length: n }, (_, i) => {
    const a = start + (i * 2 * Math.PI) / n;
    return [r * Math.sin(a), y, r * Math.cos(a)];
  });

/** A painted egg with a white band. */
const egg = ([x, y, z]: At, size: number, i: number): Part[] => [
  shape('egg', [x, y, z], size, EGGS[i % EGGS.length]!),
  shape('band', [x, y, z], size, '#fff6e0'),
];

/** A pumpkin with a glowing face, `size` wide, standing at `at` and turned to the camera. */
function lantern([x, y, z]: At, size: number): Part[] {
  const on = (right: number, up: number, near: number): At => {
    const p = seen(right * size, up * size, near * size);
    return [x + p[0], y + p[1], z + p[2]];
  };
  return [
    { pack: 'food', file: 'pumpkin-basic', at: [x, y, z], scale: size / 0.42, rotY: FRONT },
    ...[-0.17, 0.17].map((r) => shape('tri', on(r, 0.4, 0.4), [size * 0.2, size * 0.2, size * 0.3], GLOW, FRONT)),
    shape('grin', on(0, 0.17, 0.455), [size * 0.52, size * 0.42, size * 0.3], GLOW, FRONT),
  ];
}

function ghost([x, y, z]: At, size: number): Part[] {
  const eye = (r: number): At => {
    const p = seen(r * size, 0.7 * size, 0.26 * size);
    return [x + p[0], y + p[1], z + p[2]];
  };
  return [shape('ghost', [x, y, z], size, '#f4f1ff'), ...[-0.1, 0.1].map((r) => shape('ball', eye(r), [size * 0.1, size * 0.15, size * 0.1], COAL))];
}

/** A present with a ribbon. */
const present = ([x, y, z]: At, size: number, color: string, ribbon: string, rotY: number): Part[] => [
  shape('box', [x, y, z], size, color, rotY),
  shape('box', [x, y, z], [size * 0.22, size * 1.04, size * 1.04], ribbon, rotY),
  shape('box', [x, y, z], [size * 1.04, size * 1.04, size * 0.22], ribbon, rotY),
  shape('ball', [x, y + size * 1.08, z], size * 0.32, ribbon),
];

/** Two poles with a sagging line between them along x, and what hangs on it. */
function garland(hang: (at: At, i: number) => Part[]): Part[] {
  const HALF = 0.8;
  const sag = (x: number) => 1.02 + 0.3 * (x / HALF) ** 2;
  const xs = Array.from({ length: 7 }, (_, i) => -0.63 + i * 0.21);
  return [
    ...[-HALF, HALF].flatMap((x) => [shape('rod', [x, 0, 0], [0.07, 1.4, 0.07], PALETTE.wood), shape('ball', [x, 1.42, 0], 0.13, GOLD)]),
    // The line in short level pieces, near enough to a curve.
    ...Array.from({ length: 16 }, (_, i) => -0.75 + i * 0.1).map((x) => shape('box', [x, sag(x), 0], [0.11, 0.05, 0.03], COAL)),
    ...xs.flatMap((x, i) => hang([x, sag(x), 0.02], i)),
  ];
}

/** The line of small things over the entrance in each holiday (src/render/dressLayout.ts). */
const GARLANDS: Readonly<Record<HolidayId, readonly Part[]>> = {
  valentine: garland(([x, y, z], i) => [shape('heart', [x, y - 0.2, z], 0.2, i % 2 ? PINK : RED)]),
  easter: garland(([x, y, z], i) => egg([x, y - 0.2, z], 0.2, i)),
  halloween: garland(([x, y, z], i) => (i % 2 ? ghost([x, y - 0.24, z], 0.24) : [{ pack: 'food', file: 'pumpkin-basic', at: [x, y - 0.21, z], scale: 0.62 }])),
  christmas: garland(([x, y, z], i) => [shape('ball', [x, y - 0.08, z], 0.17, BAUBLES[i % BAUBLES.length]!)]),
};

/** Radius of the Christmas tree's outline at height `y`: the baubles hang on it. */
const TREE = 1.75;

/** The decorations of the holidays (DecorationDef.holiday) and their garlands, in glTF units with y = 0 on the ground. */
export const HOLIDAY_COMPOSITES: Readonly<Record<string, readonly Part[]>> = {
  'heart-gate': [
    shape('heartRing', [0, 0.04, 0], [1, 1.15, 0.8], RED, FRONT),
    ...[-0.3, 0.3].map((r) => nature('plant_bushLarge', seen(r, 0, 0), 0.9, r * 4)),
    ...[-0.36, -0.14, 0.14, 0.36].map((r, i) => nature('flower_redA', seen(r, 0, 0.2), 1, i * 1.7, { colorRed: i % 2 ? PINK : RED })),
  ],
  'rose-bed': [
    ...around(7, 0.22, 0).map((at, i) => nature('flower_redA', at, 1.35, i * 2.3, { colorRed: i % 3 === 2 ? PINK : RED })),
    ...around(11, 0.38, 0).map((at, i) => nature('flower_redA', at, 1.1, i * 1.7, { colorRed: i % 4 === 3 ? '#fff0f3' : RED })),
    shape('rod', [0, 0, 0], [0.04, 0.5, 0.04], PALETTE.wood),
    shape('heart', [0, 0.42, 0], 0.34, PINK, FRONT),
  ],
  'egg-nest': [
    shape('ring', [0, 0.09, 0], [0.88, 0.9, 0.88], '#c79a55'),
    shape('ring', [0, 0.19, 0], [0.96, 0.8, 0.96], '#dcb46b', 0.26),
    shape('rod', [0, 0, 0], [0.8, 0.1, 0.8], '#b98a48'),
    ...around(5, 0.2, 0.08, 0.4).flatMap((at, i) => egg(at, 0.42, i)),
    ...egg([0, 0.2, 0], 0.42, 5),
    ...around(6, 0.44, 0, 0.2).map((at, i) => nature('grass_leafs', at, 1, i)),
  ],
  'egg-tree': [
    nature('tree_oak', [0, 0, 0], 1.05, 0, { leafsGreen: '#a5cf6a' }),
    ...around(5, 0.37, 0.5, 0.5).flatMap((at, i) => egg(at, 0.2, i)),
    ...around(5, 0.34, 0.82, 1.1).flatMap((at, i) => egg(at, 0.2, i + 2)),
    ...egg([0.24, 0.02, 0.32], 0.2, 1),
    ...egg([0.36, 0.02, 0.14], 0.2, 3),
  ],
  'jack-o-lantern': [
    shape('box', [0, 0, 0], [0.6, 0.12, 0.6], '#d9b45a'),
    ...lantern([0, 0.12, 0], 0.76),
    ...lantern(seen(0.34, 0, 0.3), 0.28),
  ],
  'ghost-tree': [
    nature('tree_thin_dark', [-0.05, 0, -0.05], 1.05, 0, { leafsDark: '#5b4a78', woodBarkDark: '#3b3240' }),
    ...ghost(seen(-0.3, 0.12, 0.2), 0.42),
    ...ghost(seen(0.3, 0.3, 0.16), 0.36),
    ...ghost(seen(0.02, 0.62, 0.34), 0.28),
  ],
  'christmas-tree': [
    nature('tree_pineRoundF', [0, 0, 0], TREE, 0),
    nature('tree_pineRoundF', [0, 0.07 * TREE, 0], TREE * 0.985, 0, { leafsDark: SNOW }),
    ...around(9, 0.43, 0.62).map((at, i) => shape('ball', at, 0.15, BAUBLES[i % 4]!)),
    ...around(7, 0.33, 1.05, 0.3).map((at, i) => shape('ball', at, 0.14, BAUBLES[(i + 1) % 4]!)),
    ...around(5, 0.21, 1.5, 0.6).map((at, i) => shape('ball', at, 0.13, BAUBLES[(i + 2) % 4]!)),
    shape('star', [0, 2.22, 0], 0.44, GOLD, FRONT),
    ...present(seen(-0.5, 0, 0.42), 0.3, RED, GOLD, 0.3),
    ...present(seen(0.1, 0, 0.72), 0.24, '#4b8fe0', '#f2f2f2', 0.9),
    ...present(seen(0.56, 0, 0.4), 0.34, '#3f9a58', RED, 1.2),
  ],
  snowman: [
    shape('ball', [0, 0.24, 0], [0.62, 0.56, 0.62], SNOW),
    shape('ball', [0, 0.6, 0], 0.44, SNOW),
    shape('ball', [0, 0.92, 0], 0.32, SNOW),
    shape('ring', [0, 0.77, 0], [0.36, 0.5, 0.36], RED),
    shape('box', seen(0.1, 0.52, 0.21), [0.08, 0.24, 0.04], RED, FRONT),
    shape('rod', [0, 1.03, 0], [0.4, 0.03, 0.4], COAL),
    shape('rod', [0, 1.05, 0], [0.25, 0.2, 0.25], COAL),
    shape('spike', seen(0, 0.91, 0.14), [0.07, 0.07, 0.22], ORANGE, FRONT),
    ...[-0.06, 0.06].map((r) => shape('ball', seen(r, 0.98, 0.14), 0.05, COAL)),
    ...[0.68, 0.56].map((y) => shape('ball', seen(-0.02, y, 0.215), 0.05, COAL)),
    shape('twig', seen(0.18, 0.62, 0), [0.4, 0.4, 0.4], PALETTE.wood, FRONT),
    shape('twig', seen(-0.18, 0.62, 0), [0.4, 0.4, 0.4], PALETTE.wood, FRONT + Math.PI),
  ],
  ...Object.fromEntries(Object.entries(GARLANDS).map(([id, parts]) => [`garland-${id}`, parts])),
};

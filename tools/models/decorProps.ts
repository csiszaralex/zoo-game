import { PALETTE } from '../../src/render/palette';
import { QUARTER, wall, type Part } from './parts';

type At = [number, number, number];
type Colors = Readonly<Record<string, string>>;

const nature = (file: string, at: At = [0, 0, 0], scale = 1, rotY = 0, colors?: Colors): Part => ({ pack: 'nature', file, at, scale, rotY, colors });
const town = (file: string, at: At = [0, 0, 0], scale = 1, rotY = 0): Part => ({ pack: 'town', file, at, scale, rotY });

const SAND: Colors = { stone: PALETTE.sandstone, _defaultMat: PALETTE.sandstoneLight, dirt: PALETTE.sandstone, woodInner: PALETTE.sandstoneLight };
const FLAME: Colors = { leafsGreen: '#ff8a1f' };
const FLAME_CORE: Colors = { leafsGreen: '#ffd23f' };
const CANVAS: Colors = { colorRed: '#d9a441', colorRedDark: '#b9822c' };
const SNOW = '#f2f8fc';
/** The kit's flowers and autumn orange are pale beside the game's greens. */
const VIVID: Colors = { colorYellow: '#ffc21a', colorPurple: '#8e55d6', leafsFall: '#ee8322' };

/** `n` parts on a circle of radius `r`, each made from its angle and its index. */
const ring = (n: number, r: number, part: (at: At, angle: number, i: number) => Part): Part[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i * 2 * Math.PI) / n;
    return part([r * Math.sin(a), 0, r * Math.cos(a)], a, i);
  });

/**
 * A pine under snow; the kit has none. The same tree in white, moved up a little, covers the top of every tier and
 * leaves a green rim under it.
 */
function snowyPine(file: string, at: At, scale: number, rotY = 0): Part[] {
  return [nature(file, at, scale, rotY), nature(file, [at[0], at[1] + 0.07 * scale, at[2]], scale * 0.985, rotY, { leafsDark: SNOW })];
}

/** A low heap of snow. */
const snowHeap = (at: At, scale: number, rotY = 0): Part => nature('stone_smallFlatA', at, scale, rotY, { stone: SNOW });

/** A bed of `flower` around one in the middle. */
const flowers = (flower: string, other: string): Part[] => [
  nature(other, [0, 0, 0], 1.3, 0, VIVID),
  ...ring(6, 0.2, (at, a, i) => nature(i % 3 === 2 ? other : flower, at, 1.3, a * 2.3, VIVID)),
  ...ring(9, 0.35, (at, a, i) => nature(i % 4 === 3 ? other : flower, at, 1.2, a * 1.7, VIVID)),
];

/**
 * The decorations of the themes (DecorationDef.theme) put together from several files, in glTF units with y = 0 on the
 * ground: one unit is about one tile.
 */
export const DECOR_COMPOSITES: Readonly<Record<string, readonly Part[]>> = {
  // Both hedges stand on the +x edge of their cell; here they run along z through the middle of the tile, from side to
  // side, so neighbouring pieces join.
  'hedge-row': [town('hedge-large', [-0.3, 0, 0])],
  'hedge-arch': [town('hedge-large-gate', [-0.3, 0, 0])],
  'purple-flowers': flowers('flower_purpleA', 'flower_purpleC'),
  'yellow-flowers': flowers('flower_yellowA', 'flower_yellowC'),
  'potted-plant': [nature('pot_large', [0, 0, 0], 1.3), nature('plant_bushLarge', [0, 0.17, 0], 1.7), nature('flower_redA', [0.12, 0.42, 0.14], 0.9), nature('flower_yellowA', [-0.14, 0.42, 0.1], 0.9, 1)],
  'pumpkin-patch': [
    ...[-0.47, 0.47].flatMap((z) => [-0.45, 0.45].map((x) => nature('crops_dirtDoubleRow', [x, 0.02, z], 0.9))),
    ...[
      [-0.65, -0.6, 1.3],
      [-0.1, -0.35, 1],
      [0.55, -0.6, 1.5],
      [-0.5, 0.35, 1.6],
      [0.15, 0.6, 1.1],
      [0.65, 0.2, 1.25],
    ].map(([x, z, scale], i) => nature('crop_pumpkin', [x!, 0.02, z!], scale!, i * 1.3, VIVID)),
    nature('crops_leafsStageB', [0.05, 0, -0.75], 0.6),
    nature('crops_leafsStageB', [-0.75, 0, 0.75], 0.6),
    nature('sign', [0.78, 0, 0.78], 1.3, QUARTER / 2),
  ],
  'mushroom-ring': [
    ...ring(7, 0.33, (at, a, i) => nature(['mushroom_red', 'mushroom_tanTall', 'mushroom_redTall', 'mushroom_tan'][i % 4]!, at, 1.5 + (i % 3) * 0.25, a)),
    nature('grass_leafs', [0, 0, 0], 1.2),
  ],
  'log-pile': [nature('log_stackLarge', [0, 0, 0], 1.3), nature('mushroom_tanGroup', [0.36, 0, 0.3], 0.8)],
  'old-stump': [nature('stump_roundDetailed', [0, 0, 0], 2), nature('mushroom_redGroup', [0.3, 0, 0.3], 1), nature('grass_leafs', [-0.32, 0, 0.26], 1.1)],
  'palm-tree': [nature('tree_palmDetailedTall', [0, 0, 0], 1), nature('plant_flatShort', [0.16, 0, 0.14], 1), nature('plant_flatShort', [-0.17, 0, 0.1], 0.9, 1)],
  'palm-grove': [
    nature('tree_palmDetailedTall', [-0.35, 0, -0.35], 1.25),
    nature('tree_palmBend', [0.42, 0, -0.1], 1, 1),
    nature('tree_palmDetailedShort', [-0.25, 0, 0.45], 0.9, 2),
    nature('plant_bushLarge', [0.35, 0, 0.55], 1.6),
    nature('rock_tallH', [0.7, 0, 0.45], 0.7, 0.6, SAND),
    nature('plant_flatTall', [0.05, 0, 0.05], 1.6),
  ],
  'cactus-garden': [
    nature('platform_beach', [0, 0, -0.42], 2, 0, SAND),
    nature('platform_beach', [0, 0, 0.42], 2, Math.PI, SAND),
    nature('cactus_tall', [-0.4, 0.05, -0.4], 1.5),
    nature('cactus_tall', [0.5, 0.05, -0.15], 1.1, 1.2),
    nature('cactus_short', [-0.05, 0.05, 0.35], 1.2, 0.5),
    nature('cactus_short', [-0.6, 0.05, 0.45], 0.9, 2),
    nature('stone_tallF', [0.3, 0.05, -0.6], 1, 0, SAND),
    nature('stone_smallFlatA', [0.55, 0.05, 0.55], 1, 0.7, SAND),
    nature('flower_redB', [0.3, 0.05, 0.5], 1.2),
  ],
  sandstone: [
    nature('stone_tallA', [-0.1, 0, -0.2], 1.5, 0.3, SAND),
    nature('stone_tallJ', [0.55, 0, 0.3], 1.4, 0, SAND),
    nature('stone_tallH', [-0.4, 0, 0.5], 1, 1, SAND),
    nature('stone_smallFlatA', [0.15, 0, 0.7], 1.3, 0.4, SAND),
    nature('grass_large', [0.7, 0, -0.5], 1),
  ],
  'camp-tent': [
    nature('tent_detailedOpen', [-0.1, 0, -0.2], 1.75, QUARTER / 2, CANVAS),
    nature('log', [0.55, 0, 0.55], 1.2, QUARTER / 2 + QUARTER),
    nature('pot_small', [-0.68, 0, 0.6], 1),
    nature('sign', [0.8, 0, -0.1], 1.2, QUARTER / 2),
  ],
  campfire: [
    nature('campfire_stones', [0, 0, 0], 1.25),
    nature('campfire_logs', [0, 0.05, 0], 1.4),
    nature('plant_flatTall', [0, 0.08, 0], 1.5, 0, FLAME),
    nature('plant_flatTall', [0, 0.08, 0], 1.05, 0.6, FLAME_CORE),
  ],
  canoes: [
    nature('log', [0, 0, -0.45], 1.5, QUARTER),
    nature('log', [0, 0, 0.45], 1.5, QUARTER),
    nature('canoe', [-0.35, 0.24, 0], 1.5),
    nature('canoe', [0.3, 0.24, 0], 1.5, 0, { leafsFall: '#3f8a93' }),
    nature('canoe_paddle', [0.78, 0.05, 0.1], 1.7, 0.15),
  ],
  'autumn-tree': [nature('tree_detailed_fall', [0, 0, 0], 1, 0, VIVID)],
  'snowy-pine': [...snowyPine('tree_pineRoundA', [0, 0, 0], 1.15), snowHeap([0.24, 0, 0.24], 0.8), snowHeap([-0.24, 0, 0.2], 0.7, 1)],
  'snowy-grove': [
    ...snowyPine('tree_pineTallC_detailed', [-0.4, 0, -0.45], 1.3),
    ...snowyPine('tree_pineRoundA', [0.45, 0, -0.25], 1.2, 1),
    ...snowyPine('tree_pineRoundC', [-0.2, 0, 0.45], 1, 2),
    snowHeap([0.45, 0, 0.5], 1.7, 0.4),
    snowHeap([-0.7, 0, 0.3], 1),
    snowHeap([0.05, 0, 0.05], 1.5, 1.4),
  ],
  obelisk: [
    // Two steps: blocks sunk into the ground, so only their tops show.
    nature('statue_block', [0, -1.15, 0], 4),
    nature('statue_block', [0, -0.5, 0], 2.8),
    nature('statue_obelisk', [0, 0.45, 0], 2.4),
    ...[-0.72, 0.72].flatMap((x) => [-0.72, 0.72].map((z) => nature('plant_bushLarge', [x, 0, z], 0.9))),
  ],
  ruins: [
    ...[-0.9, 0, 0.9].flatMap((x) => [nature('platform_stone', [x, 0, -0.35], 1), nature('platform_stone', [x, 0, 0.35], 1, Math.PI)]),
    nature('statue_column', [-1.05, 0, -0.95], 2),
    nature('statue_column', [-0.35, 0, -0.95], 2),
    nature('statue_column', [0.35, 0, -0.95], 2),
    nature('statue_columnDamaged', [1.05, 0, -0.95], 2),
    nature('statue_columnDamaged', [-1.05, 0, 0.95], 1.6),
    nature('statue_block', [0, 0, 0.1], 1.3),
    nature('statue_columnDamaged', [1.05, 0, 0.95], 2),
    nature('stone_smallFlatA', [0.3, 0, 1], 1.4),
    nature('stone_largeA', [-0.4, 0, 1.05], 0.5, 1),
    nature('plant_bushLarge', [0.7, 0, 0.5], 1.1),
    nature('grass_large', [-1.1, 0, 0.1], 1.1),
    nature('grass_large', [1.1, 0, -0.2], 1.1),
  ],
  // The kit's windmill is only the sails; they look along x. The tower is two round stone storeys under a pointed roof.
  windmill: [
    town('wall-rounded', [-0.3, 0, 0], 1.35),
    town('wall-rounded', [-0.3, 1.35, 0], 1.1),
    town('roof-high-point', [-0.3, 2.45, 0], 1.05),
    town('windmill', [0.55, 2.15, 0], 0.88),
    town('fence', [-0.5, 0, 1.2], 1, -QUARTER),
    nature('crops_wheatStageB', [0.9, 0, 1.05], 1.2),
    nature('crops_wheatStageB', [0.45, 0, 1.1], 1.1, 1),
    nature('crops_wheatStageB', [1.1, 0, 0.6], 1.1, 2),
    nature('plant_bushLarge', [-1.1, 0, -0.9], 1.4),
  ],
  // The kit's watermill is only the wheel; it turns around x beside a stone house, over a channel along z.
  watermill: [
    ...[-0.9, 0.05].flatMap((x, i) => [
      wall(i === 0 ? 'wall-door' : 'wall-window-shutters', x, -QUARTER),
      wall('wall-window-shutters', x, QUARTER),
      wall('wall', x, i === 0 ? Math.PI : 0),
      town('roof-high-gable', [x, 1, 0]),
    ]),
    ...[-1, 0, 1].map((z) => town('fountain-center', [1, 0, z])),
    town('watermill', [1, 0.78, 0], 0.95),
    nature('lily_large', [1.05, 0.2, 1.15], 1),
    nature('plant_bushLarge', [-1.15, 0, 0.95], 1.3),
    nature('plant_flatTall', [0.45, 0, 1.2], 1.3),
    nature('plant_flatTall', [0.42, 0, -1.2], 1.3, 1),
    nature('log_stack', [-0.3, 0, 1], 1, QUARTER),
  ],
};

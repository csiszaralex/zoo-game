import type { ShapeName } from './shapes';

/** The Kenney packs the props are read from (PACK_DIRS in import-props.ts). */
export type Pack = 'nature' | 'town' | 'characters' | 'food';

/**
 * One kit file or shape (shapes.ts) of a prop: scaled by `scale`, turned `rotY` radians around y, then moved to `at` (glTF units, y up),
 * before merging.
 */
export type Part = PartPlace & ({ pack: Pack; file: string } | { pack: 'shape'; file: ShapeName });

interface PartPlace {
  at?: [number, number, number];
  rotY?: number;
  /** One factor, or one along each axis. */
  scale?: number | readonly [number, number, number];
  colors?: Readonly<Record<string, string>>;
  /** For a skinned file: the clip whose first frame is baked into the vertices and the joint nodes (bakePose). */
  pose?: string;
}

export const QUARTER = Math.PI / 2;

/**
 * A Fantasy Town wall stands on the +x edge of its 1 x 1 cell (x from 0.4 to 0.5): turned by -QUARTER it stands on the
 * +z edge, by QUARTER on the -z edge, by PI on the -x edge.
 */
export function wall(file: string, cellX: number, rotY: number): Part {
  return { pack: 'town', file, at: [cellX, 0, 0], rotY };
}

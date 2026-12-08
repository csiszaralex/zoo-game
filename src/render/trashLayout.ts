import { BIN_CAPACITY } from '../data';
import type { PathObj } from '../game';
import { t } from '../i18n/t';
import { between, seeded } from './random';
import { PATH_HEIGHT, tileCenter } from './tiles';

/** Size of a piece of trash on the ground (its half extent). */
export const TRASH_PIECE_SCALE = 0.08;

/**
 * Where the pieces of a path tile lie, from its center: away from the back (-x, -z) corner, where a lantern or a bin
 * stands (CORNER_OFFSET in objectProps.ts), and far enough apart that two never overlap.
 */
const SLOTS: readonly (readonly [number, number])[] = [
  [0.2, 0.12],
  [-0.12, 0.24],
  [0.16, -0.18],
];
/** How far each piece is nudged from its slot, so two littered tiles do not look alike. */
const JITTER = 0.04;

/** A piece of trash on the ground; `look` picks its colour (TRASH_COLORS in Trash.tsx), by its slot. */
export interface TrashPiece {
  pos: [number, number, number];
  scale: number;
  look: number;
}

/** The pieces of trash on `paths`: one small heap per piece, placed by the tile's id, the same on every render. */
export function trashPieces(paths: readonly PathObj[]): TrashPiece[] {
  const pieces: TrashPiece[] = [];
  for (const p of paths) {
    if (p.trash === 0) continue;
    const rand = seeded(p.id);
    const [cx, , cz] = tileCenter(p.x, p.y);
    SLOTS.slice(0, p.trash).forEach(([dx, dz], look) => {
      pieces.push({
        pos: [cx + dx + between(-JITTER, JITTER, rand), PATH_HEIGHT + TRASH_PIECE_SCALE * 0.6, cz + dz + between(-JITTER, JITTER, rand)],
        scale: TRASH_PIECE_SCALE,
        look,
      });
    });
  }
  return pieces;
}

/** A bin's fill against its capacity, as its label shows it (BinFillLabel): "12/20". */
export function binFillLine(fill: number): string {
  return t('info.binFill', { fill, capacity: BIN_CAPACITY });
}

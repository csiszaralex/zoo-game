import { getDecoration } from '../data';
import { canPlace } from '../game';
import type { PlacedObject } from '../game';
import { useGameStore } from '../store/gameStore';
import { PALETTE } from './palette';
import { tileCenter, type TileXY } from './tiles';

/** What the player is about to place: a path, or a catalog definition by id. */
export type Placement =
  | { kind: 'path'; size: 1 }
  | { kind: Exclude<PlacedObject['kind'], 'path'>; defId: string; size: number };

const GHOST_HEIGHT = 0.3;

/** Translucent box over the footprint anchored at the hovered tile: green when canPlace allows it, red otherwise. */
export function PlacementGhost({ placement, tile }: { placement: Placement; tile: TileXY }) {
  const state = useGameStore((s) => s.state);
  const pathOnly = placement.kind === 'decor' && getDecoration(placement.defId).pathOnly;
  const error = canPlace(
    state,
    placement.kind,
    placement.size,
    tile.x,
    tile.y,
    undefined,
    placement.kind === 'decor' ? { pathOnly } : undefined,
  );
  // The anchor tile is the footprint's minimum corner (as in footprint), so the box extends toward +x and +z.
  const [ax, , az] = tileCenter(tile.x, tile.y);
  const offset = (placement.size - 1) / 2;

  return (
    <mesh position={[ax + offset, GHOST_HEIGHT / 2, az + offset]} raycast={() => null}>
      <boxGeometry args={[placement.size - 0.04, GHOST_HEIGHT, placement.size - 0.04]} />
      <meshStandardMaterial
        color={error === null ? PALETTE.ghostOk : PALETTE.ghostBad}
        transparent
        opacity={0.45}
        depthWrite={false}
      />
    </mesh>
  );
}

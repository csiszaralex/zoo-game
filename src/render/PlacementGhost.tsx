import { now, useGameStore } from '../store/gameStore';
import { PALETTE } from './palette';
import { placementAllowed, type Placement } from './placement';
import { tileCenter, type TileXY } from './tiles';

const GHOST_HEIGHT = 0.3;

/**
 * Translucent box over the footprint anchored at the hovered tile: green when the click's place or move command
 * would succeed there (placementAllowed), red otherwise.
 */
export function PlacementGhost({ placement, tile }: { placement: Placement; tile: TileXY }) {
  const state = useGameStore((s) => s.state);
  const ok = placementAllowed(state, placement, tile, now());
  // The anchor tile is the footprint's minimum corner (as in footprint), so the box extends toward +x and +z.
  const [ax, , az] = tileCenter(tile.x, tile.y);
  const offset = (placement.size - 1) / 2;

  return (
    <mesh position={[ax + offset, GHOST_HEIGHT / 2, az + offset]} raycast={() => null}>
      <boxGeometry args={[placement.size - 0.04, GHOST_HEIGHT, placement.size - 0.04]} />
      <meshStandardMaterial
        color={ok ? PALETTE.ghostOk : PALETTE.ghostBad}
        transparent
        opacity={0.45}
        depthWrite={false}
      />
    </mesh>
  );
}

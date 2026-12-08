import { now, useGameStore } from '../store/gameStore';
import { PALETTE } from './palette';
import { pathLinePlan } from './pathLine';
import type { PathTypeId } from '../data';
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

/** Height of a path line preview box: flatter than a building's ghost, it lies on the ground like the path. */
const LINE_GHOST_HEIGHT = 0.08;

/**
 * The path of `type` a second click would lay from `anchor` to `tile` (pathLinePlan): the tiles it places in green
 * (replaced paths of another type included), the tiles it cannot place in red; tiles already of `type` are not drawn.
 */
export function PathLineGhost({ anchor, tile, type }: { anchor: TileXY; tile: TileXY; type: PathTypeId }) {
  const state = useGameStore((s) => s.state);
  const plan = pathLinePlan(state, anchor, tile, type);
  const box = (t: TileXY, ok: boolean) => {
    const [x, , z] = tileCenter(t.x, t.y);
    return (
      <mesh key={`${t.x},${t.y}`} position={[x, LINE_GHOST_HEIGHT / 2, z]} raycast={() => null}>
        <boxGeometry args={[0.96, LINE_GHOST_HEIGHT, 0.96]} />
        <meshStandardMaterial color={ok ? PALETTE.ghostOk : PALETTE.ghostBad} transparent opacity={0.45} depthWrite={false} />
      </mesh>
    );
  };
  return (
    <>
      {plan.tiles.map((t) => box(t, true))}
      {plan.blocked.map((t) => box(t, false))}
    </>
  );
}

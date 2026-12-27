import { Suspense, useMemo } from 'react';
import { MeshStandardMaterial } from 'three';
import { useGameStore } from '../store/gameStore';
import { CrossMark } from './CrossMark';
import { ModelErrorBoundary } from './ModelErrorBoundary';
import { objectPropPiece, type ObjectPropPiece } from './objectProps';
import { PALETTE } from './palette';
import { pathLinePlan } from './pathLine';
import type { PathTypeId } from '../data';
import type { Placement } from './placement';
import { usePropGeometry } from './PropInstances';
import { tileCenter, type TileXY } from './tiles';

const GHOST_HEIGHT = 0.3;

/** The see-through material of what is being placed. It glows in the box's colour, since a large model hides the box. */
const ghostMaterial = (glow: string) =>
  new MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 1, transparent: true, opacity: 0.75, emissive: glow, emissiveIntensity: 0.45 });
const GHOST_OK_MATERIAL = ghostMaterial(PALETTE.ghostOk);
const GHOST_BAD_MATERIAL = ghostMaterial(PALETTE.ghostBad);

function GhostModel({ kind, piece, ok }: { kind: string; piece: ObjectPropPiece; ok: boolean }) {
  const geometry = usePropGeometry(kind);
  const material = ok ? GHOST_OK_MATERIAL : GHOST_BAD_MATERIAL;
  return <mesh geometry={geometry} material={material} position={piece.pos} rotation-y={piece.rotY} scale={piece.scale} raycast={() => null} />;
}

interface PlacementGhostProps {
  placement: Placement;
  tile: TileXY;
  /** The id the object has or will get: it decides how a natural decoration stands (objectPropPiece). */
  id: number;
  ok: boolean;
}

/**
 * Translucent box over the footprint anchored at the hovered tile: green when the click's place or move command
 * would succeed there (`ok`, from placementVerdict in Scene), red with a cross over it otherwise. In it stands the model, turned as it would
 * be placed; a habitat, a path and a golden statue have the box alone.
 */
export function PlacementGhost({ placement, tile, id, ok }: PlacementGhostProps) {
  // The anchor tile is the footprint's minimum corner (as in footprint), so the box extends toward +x and +z.
  const [ax, , az] = tileCenter(tile.x, tile.y);
  const offset = (placement.size - 1) / 2;
  const model = useMemo(() => objectPropPiece({ ...placement, id, x: tile.x, y: tile.y }), [placement, id, tile]);

  return (
    <>
      <mesh position={[ax + offset, GHOST_HEIGHT / 2, az + offset]} raycast={() => null}>
        <boxGeometry args={[placement.size - 0.04, GHOST_HEIGHT, placement.size - 0.04]} />
        <meshStandardMaterial
          color={ok ? PALETTE.ghostOk : PALETTE.ghostBad}
          transparent
          opacity={0.45}
          depthWrite={false}
        />
      </mesh>
      {!ok && <CrossMark position={[ax + offset, GHOST_HEIGHT, az + offset]} size={placement.size} />}
      {model && (
        <ModelErrorBoundary key={model.kind} fallback={null}>
          <Suspense fallback={null}>
            <GhostModel {...model} ok={ok} />
          </Suspense>
        </ModelErrorBoundary>
      )}
    </>
  );
}

/** Height of a path line preview box: flatter than a building's ghost, it lies on the ground like the path. */
const LINE_GHOST_HEIGHT = 0.08;

/**
 * The path of `type` a second click would lay from `anchor` to `tile` (pathLinePlan): the tiles it places in green
 * (replaced paths of another type included), the tiles it cannot place in red with a cross; tiles already of `type` are not drawn.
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
      {plan.blocked.map((t) => {
        const [x, , z] = tileCenter(t.x, t.y);
        return <CrossMark key={`${t.x},${t.y}`} position={[x, LINE_GHOST_HEIGHT, z]} size={1} />;
      })}
    </>
  );
}

import { useMemo } from 'react';
import type { Object3D } from 'three';
import type { HabitatObj } from '../game';
import { FENCE_HEIGHT, FENCE_POST_SIZE, fencePieces, type FencePiece } from './fence';
import { InstancedPieces } from './InstancedPieces';
import { PALETTE } from './palette';

/**
 * Instance capacity for `n` pieces: the next power of two (at least 64). The mesh is keyed by it, so it
 * is rebuilt only when the fence outgrows it, not on every new habitat.
 */
function capacityFor(n: number): number {
  let c = 64;
  while (c < n) c *= 2;
  return c;
}

function placePiece(p: FencePiece, target: Object3D) {
  target.position.set(...p.pos);
  target.scale.set(...p.scale);
}

interface FenceInstancesProps {
  habitats: readonly HabitatObj[];
  /** Opens the clicked fence's habitat; undefined lets clicks through (placement mode). */
  onHabitatClick: ((id: number) => void) | undefined;
}

/**
 * The fences of every habitat in two InstancedMeshes, so two draw calls per render pass (the main pass
 * and the shadow pass each draw both): all posts in one, all rails in the other (a unit box scaled per
 * rail). A click on a fence opens its habitat, like a click on the habitat ground.
 */
export function FenceInstances({ habitats, onHabitatClick }: FenceInstancesProps) {
  const { posts, rails } = useMemo(() => fencePieces(habitats), [habitats]);
  const onPieceClick = useMemo(() => onHabitatClick && ((p: FencePiece) => onHabitatClick(p.habitatId)), [onHabitatClick]);
  const postCapacity = capacityFor(posts.length);
  const railCapacity = capacityFor(rails.length);
  return (
    <>
      <InstancedPieces
        key={`posts-${postCapacity}`}
        capacity={postCapacity}
        pieces={posts}
        place={placePiece}
        onPieceClick={onPieceClick}
        castShadow
      >
        <boxGeometry args={[FENCE_POST_SIZE, FENCE_HEIGHT, FENCE_POST_SIZE]} />
        <meshStandardMaterial color={PALETTE.fence} flatShading />
      </InstancedPieces>
      <InstancedPieces
        key={`rails-${railCapacity}`}
        capacity={railCapacity}
        pieces={rails}
        place={placePiece}
        onPieceClick={onPieceClick}
        castShadow
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={PALETTE.wood} flatShading />
      </InstancedPieces>
    </>
  );
}

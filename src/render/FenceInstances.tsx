import { useMemo } from 'react';
import { ConeGeometry, CylinderGeometry, type BufferGeometry, type Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { HabitatObj } from '../game';
import { FENCE_HEIGHT, FENCE_POST_SIZE, fencePieces, type FencePiece } from './fence';
import { InstancedPieces, capacityFor } from './InstancedPieces';
import { PALETTE } from './palette';

/** Sides of the round post and its pointed cap; the cap is this share of the post's height. */
const POST_SIDES = 6;
const POST_CAP = 0.18;

/**
 * A fence post: a six-sided log FENCE_POST_SIZE across with a pointed cap, FENCE_HEIGHT tall in all and centered on
 * the origin like the box it replaces (fencePieces places posts at FENCE_HEIGHT / 2).
 */
function postGeometry(): BufferGeometry {
  const r = FENCE_POST_SIZE / 2;
  const capH = FENCE_HEIGHT * POST_CAP;
  const logH = FENCE_HEIGHT - capH;
  const log = new CylinderGeometry(r, r, logH, POST_SIDES).translate(0, -FENCE_HEIGHT / 2 + logH / 2, 0);
  const cap = new ConeGeometry(r, capH, POST_SIDES).translate(0, FENCE_HEIGHT / 2 - capH / 2, 0);
  const merged = mergeGeometries([log, cap]);
  log.dispose();
  cap.dispose();
  if (!merged) throw new Error('fence post geometry could not be merged');
  return merged;
}

let post: BufferGeometry | undefined;
/** The post geometry, shared by every fence and made on first use. */
function sharedPost(): BufferGeometry {
  post ??= postGeometry();
  return post;
}

function placePiece(p: FencePiece, target: Object3D) {
  target.position.set(...p.pos);
  target.scale.set(...p.scale);
}

/** Sides of the rail's rounded profile, and how much slimmer it is than the size fencePieces gives the rail. */
const RAIL_SIDES = 8;
const RAIL_SLIM = 0.8;

/**
 * A rail: a slim eight-sided rod of length 1 along x, its profile RAIL_SLIM of a unit square across, so it is scaled
 * per rail like the box it replaces.
 */
function railGeometry(): BufferGeometry {
  return new CylinderGeometry(RAIL_SLIM / 2, RAIL_SLIM / 2, 1, RAIL_SIDES).rotateZ(Math.PI / 2);
}

let rail: BufferGeometry | undefined;
/** The rail geometry, shared by every fence and made on first use. */
function sharedRail(): BufferGeometry {
  rail ??= railGeometry();
  return rail;
}

/**
 * A rail from fencePieces, whose size runs along x or along z: the rod (along x) is turned a quarter round y for a rail
 * along z, so its length always runs along the rail and its profile keeps the rail's height and thickness.
 */
function placeRail(p: FencePiece, target: Object3D) {
  const [sx, sy, sz] = p.scale;
  target.position.set(...p.pos);
  if (sz > sx) {
    target.rotation.set(0, Math.PI / 2, 0);
    target.scale.set(sz, sy, sx);
  } else {
    target.rotation.set(0, 0, 0);
    target.scale.set(sx, sy, sz);
  }
}

interface FenceInstancesProps {
  habitats: readonly HabitatObj[];
  /** Opens the clicked fence's habitat; undefined lets clicks through (placement mode). */
  onHabitatClick: ((id: number) => void) | undefined;
}

/**
 * The fences of every habitat in two InstancedMeshes, so two draw calls per render pass (the main pass
 * and the shadow pass each draw both): all posts in one (a pointed six-sided log), all rails in the other (a slim
 * eight-sided rod, scaled and turned per rail). A click on a fence opens its habitat, like a click on the habitat
 * ground.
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
        <primitive object={sharedPost()} attach="geometry" />
        <meshStandardMaterial color={PALETTE.fence} flatShading />
      </InstancedPieces>
      <InstancedPieces
        key={`rails-${railCapacity}`}
        capacity={railCapacity}
        pieces={rails}
        place={placeRail}
        onPieceClick={onPieceClick}
        castShadow
      >
        <primitive object={sharedRail()} attach="geometry" />
        <meshStandardMaterial color={PALETTE.wood} flatShading />
      </InstancedPieces>
    </>
  );
}

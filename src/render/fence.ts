import type { Object3D } from 'three';
import { footprint } from '../game';
import type { HabitatObj } from '../game';
import { FENCE_INSET, extent, tilesCenter } from './tiles';

export const FENCE_HEIGHT = 0.35;
/** Width and depth of a fence post: the thickness of its six-sided log (with the pointed cap it is FENCE_HEIGHT tall). */
export const FENCE_POST_SIZE = 0.07;

export interface FenceRail {
  pos: [number, number, number];
  size: [number, number, number];
}

export interface FenceLayout {
  /** Post centers on the ground (x, z); a post stands FENCE_HEIGHT tall from y = 0. */
  posts: [number, number][];
  rails: FenceRail[];
}

/** Half-size (x, z) of the fence rectangle of a habitat footprint `w` x `d` tiles big. */
export function fenceHalfSize(w: number, d: number): [number, number] {
  return [w / 2 - FENCE_INSET, d / 2 - FENCE_INSET];
}

/**
 * Posts and rails of the fence around a `w` x `d` habitat, local to the habitat center: a post at
 * every tile border along the rectangle, and two rails along each side.
 */
export function fenceLayout(w: number, d: number): FenceLayout {
  const [hw, hd] = fenceHalfSize(w, d);
  const posts: [number, number][] = [];
  for (let i = 0; i <= w; i++) {
    const x = -hw + (2 * hw * i) / w;
    posts.push([x, -hd], [x, hd]);
  }
  for (let j = 1; j < d; j++) {
    const z = -hd + (2 * hd * j) / d;
    posts.push([-hw, z], [hw, z]);
  }
  const rails: FenceRail[] = [];
  for (const h of [FENCE_HEIGHT * 0.45, FENCE_HEIGHT * 0.85]) {
    rails.push(
      { pos: [0, h, -hd], size: [2 * hw, 0.05, 0.04] },
      { pos: [0, h, hd], size: [2 * hw, 0.05, 0.04] },
      { pos: [-hw, h, 0], size: [0.04, 0.05, 2 * hd] },
      { pos: [hw, h, 0], size: [0.04, 0.05, 2 * hd] },
    );
  }
  return { posts, rails };
}

/** World transform of one fence piece and the habitat it belongs to. */
export interface FencePiece {
  habitatId: number;
  pos: [number, number, number];
  /**
   * Scale of the shared geometry: 1 for posts (the geometry is the post), the rail size for rails (the rod of
   * `railGeometry` in FenceInstances.tsx is 1 long along x and is scaled to it).
   */
  scale: [number, number, number];
}

export interface FencePieces {
  posts: FencePiece[];
  rails: FencePiece[];
}

/**
 * The posts and rails of every habitat in world coordinates, habitat by habitat in the given order. The
 * index of a piece is its instance id in FenceInstances, so a clicked instance maps back to its habitat.
 */
export function fencePieces(habitats: readonly Pick<HabitatObj, 'id' | 'kind' | 'defId' | 'x' | 'y'>[]): FencePieces {
  const posts: FencePiece[] = [];
  const rails: FencePiece[] = [];
  for (const h of habitats) {
    const tiles = footprint(h);
    const [cx, , cz] = tilesCenter(tiles);
    const [w, d] = extent(tiles);
    const layout = fenceLayout(w, d);
    for (const [x, z] of layout.posts) posts.push({ habitatId: h.id, pos: [cx + x, FENCE_HEIGHT / 2, cz + z], scale: [1, 1, 1] });
    for (const r of layout.rails) rails.push({ habitatId: h.id, pos: [cx + r.pos[0], r.pos[1], cz + r.pos[2]], scale: r.size });
  }
  return { posts, rails };
}

/** Puts a post at its position and scale; it never sets a rotation (posts are round, so they need none). */
export function placePiece(p: FencePiece, target: Object3D) {
  target.position.set(...p.pos);
  target.scale.set(...p.scale);
}

/**
 * A rail from fencePieces, whose size runs along x or along z: the rod (along x) is turned a quarter round y for a rail
 * along z, so its length always runs along the rail and its profile keeps the rail's height and thickness.
 */
export function placeRail(p: FencePiece, target: Object3D) {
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

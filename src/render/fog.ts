import { ShaderChunk } from 'three';
import { GRID_SIZE } from '../data';
import { SCENERY_OUTER } from './sceneryLayout';

/**
 * The fog starts this far from the grid center (world units, along the farther of x and z) and is full at FOG_FAR.
 * three's fog is a smoothstep between the two: clear over the grid, the apron row and most of the scenery ring, about
 * 16 % at the ring's outer edge, and the meadow beyond it dissolves into the haze.
 */
export const FOG_NEAR = GRID_SIZE / 2 + SCENERY_OUTER - 1;
export const FOG_FAR = GRID_SIZE / 2 + SCENERY_OUTER + 3;

/**
 * three's fog grows with the depth from the camera. Under the tilted orthographic camera that would fog the far side
 * of the grid as soon as the view is panned toward the near side, and never the scenery below the grid. This vertex
 * chunk measures the fog distance as the world position's distance from the grid center along the farther axis
 * instead, so the fog draws a soft square around the grid that does not move with the camera. The world position is
 * recovered from the view-space position every built-in shader has (`mvPosition`), through the inverse of the rigid
 * view matrix (transposed rotation, negated translation).
 */
const SQUARE_FOG_VERTEX = /* glsl */ `
#ifdef USE_FOG
	vec3 fogWorld = transpose( mat3( viewMatrix ) ) * ( mvPosition.xyz - viewMatrix[ 3 ].xyz );
	vFogDepth = max( abs( fogWorld.x ), abs( fogWorld.z ) );
#endif
`;

/** Replaces three's fog vertex chunk for every material compiled afterwards; call before the first render. */
export function installSquareFog(): void {
  ShaderChunk.fog_vertex = SQUARE_FOG_VERTEX;
}

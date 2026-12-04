import { ShaderChunk } from 'three';
import { GRID_SIZE } from '../data';
import { VIEW_REACH } from './viewReach';
import { SCENERY_OUTER } from './sceneryLayout';

/** How much of the haze the fog lays over the farthest ground any view can see (VIEW_REACH): a gentle fade, 0..1. */
export const FAR_HAZE = 0.25;

/**
 * The fog starts this far from the grid center (world units, along the farther of x and z), at the scenery ring's
 * outer edge, so the zoo and the ring stay clear. three's fog is a smoothstep from FOG_NEAR to FOG_FAR; FOG_FAR is set
 * so that it reaches exactly FAR_HAZE at VIEW_REACH (the smoothstep inverted at FAR_HAZE: 0.5 - sin(asin(1 - 2y) / 3)).
 */
export const FOG_NEAR = GRID_SIZE / 2 + SCENERY_OUTER;
export const FOG_FAR = FOG_NEAR + (VIEW_REACH - FOG_NEAR) / (0.5 - Math.sin(Math.asin(1 - 2 * FAR_HAZE) / 3));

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

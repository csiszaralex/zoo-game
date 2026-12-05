import { DataTexture, FloatType, NearestFilter, RGBAFormat, type MeshStandardMaterial } from 'three';
import { IDLE_CLIP, TEXELS_PER_JOINT, VISITOR_ANIM_FRAMES, WALK_CLIP } from './visitorAnimation';

/** Per-vertex joint index of a visitor geometry (renamed from the file's attribute by the Visitors component). */
export const VISITOR_JOINT = 'visitorJoint';
/**
 * Per-instance animation state of a visitor mesh, 3 floats: the walk phase and the idle phase (cycles; only the
 * fraction counts) and the walk weight (0 = idle pose, 1 = walk pose, in between a blend).
 */
export const VISITOR_ANIM = 'visitorAnim';

/** The joint matrices of one figure kind as a float texture (packJointMatrices, visitorAnimation.ts). */
export function jointTexture(packed: { data: Float32Array; width: number; height: number }): DataTexture {
  const texture = new DataTexture(packed.data, packed.width, packed.height, RGBAFormat, FloatType);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

const VERTEX_PARS = /* glsl */ `
uniform highp sampler2D visitorJoints;
attribute float ${VISITOR_JOINT};
attribute vec3 ${VISITOR_ANIM};
mat4 visitorJointAt(int joint, int row) {
  int x = joint * ${TEXELS_PER_JOINT};
  vec4 r0 = texelFetch(visitorJoints, ivec2(x, row), 0);
  vec4 r1 = texelFetch(visitorJoints, ivec2(x + 1, row), 0);
  vec4 r2 = texelFetch(visitorJoints, ivec2(x + 2, row), 0);
  // The texels are the matrix's rows; mat4() takes columns.
  return mat4(r0.x, r1.x, r2.x, 0.0, r0.y, r1.y, r2.y, 0.0, r0.z, r1.z, r2.z, 0.0, r0.w, r1.w, r2.w, 1.0);
}
mat4 visitorClipAt(int joint, int clip, float phase) {
  float f = fract(phase) * float(${VISITOR_ANIM_FRAMES});
  int f0 = int(f);
  int f1 = (f0 + 1) % ${VISITOR_ANIM_FRAMES};
  int base = clip * ${VISITOR_ANIM_FRAMES};
  return mat4(visitorJointAt(joint, base + f0) * (1.0 - fract(f)) + visitorJointAt(joint, base + f1) * fract(f));
}
`;

// Placed where three's own skinning sets up its bone matrices (skinbase_vertex): after the normal is read, before it
// and the position are transformed.
const VERTEX_SETUP = /* glsl */ `
int visitorJointIndex = int(${VISITOR_JOINT} + 0.5);
mat4 visitorPose = visitorClipAt(visitorJointIndex, ${IDLE_CLIP}, ${VISITOR_ANIM}.y) * (1.0 - ${VISITOR_ANIM}.z)
  + visitorClipAt(visitorJointIndex, ${WALK_CLIP}, ${VISITOR_ANIM}.x) * ${VISITOR_ANIM}.z;
objectNormal = normalize(mat3(visitorPose) * objectNormal);
`;

/**
 * The visitor material: a copy of `base` (so the colour, metalness and roughness stay defined once, in the prop
 * material) whose vertex shader moves each vertex by its joint's matrix, read from `joints` at the instance's phases
 * and blended by its walk weight. One per figure kind (each has its own texture); they share one compiled program.
 * Only the visitor meshes use it, so the other props keep the plain prop material. Visitors cast no shadow, so no
 * depth material is needed.
 */
export function visitorMaterial(base: MeshStandardMaterial, joints: DataTexture): MeshStandardMaterial {
  const material = base.clone();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.visitorJoints = { value: joints };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_PARS}`)
      .replace('#include <skinbase_vertex>', `#include <skinbase_vertex>\n${VERTEX_SETUP}`)
      .replace('#include <skinning_vertex>', '#include <skinning_vertex>\ntransformed = (visitorPose * vec4(transformed, 1.0)).xyz;');
  };
  material.customProgramCacheKey = () => 'visitor';
  return material;
}

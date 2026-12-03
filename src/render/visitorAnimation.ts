import { Matrix4, PropertyBinding, Vector3, type AnimationClip, type Interpolant, type KeyframeTrack, type Object3D, type Quaternion } from 'three';

// The visitor figures' walk and idle animation as data for the GPU (visitorMaterial.ts). The import
// (bakePose, tools/models/import-props.ts) leaves in each visitor file: the vertices frozen in the base pose, the joint
// nodes holding that pose, a per-vertex joint index, the joint names in order, and the clips below. Here the clips are
// sampled into joint matrices relative to the base pose and packed into one float texture per figure kind.

/** The clips a visitor file keeps; a clip's index here is its block of rows in the joint texture. */
export const VISITOR_CLIPS = ['walk', 'idle'] as const;
export const WALK_CLIP = VISITOR_CLIPS.indexOf('walk');
export const IDLE_CLIP = VISITOR_CLIPS.indexOf('idle');
/** Frames sampled evenly over each clip's one loop; the shader blends neighbouring frames. */
export const VISITOR_ANIM_FRAMES = 24;
/**
 * The per-vertex joint index in the glTF file: an index into the scene's VISITOR_JOINTS_EXTRA list, stored as an
 * unsigned byte, so a figure has at most MAX_VISITOR_JOINTS joints.
 */
export const VISITOR_JOINT_ATTRIBUTE = '_JOINT';
export const MAX_VISITOR_JOINTS = 256;
/** The joint index attribute's name in a loaded geometry: GLTFLoader names a custom attribute in lower case. */
export const LOADED_VISITOR_JOINT_ATTRIBUTE = VISITOR_JOINT_ATTRIBUTE.toLowerCase();
/** Key of the scene extras (the loaded scene's userData) holding the joint node names, in joint index order. */
export const VISITOR_JOINTS_EXTRA = 'visitorJoints';
/** The leg joints: their swing sets how far a walk cycle carries the figure (walkCycleLength). */
export const VISITOR_LEG_JOINTS = ['leg-left', 'leg-right'] as const;
/** Texels per joint matrix: the top three rows of an affine 4 x 4 matrix, one RGBA texel each. */
export const TEXELS_PER_JOINT = 3;

/** The joint node names a loaded visitor scene lists in its extras. */
export function visitorJointNames(scene: Object3D): string[] {
  const names: unknown = scene.userData[VISITOR_JOINTS_EXTRA];
  if (!Array.isArray(names) || !names.every((n) => typeof n === 'string')) throw new Error(`scene without ${VISITOR_JOINTS_EXTRA}`);
  return names;
}

type Animated = Vector3 | Quaternion;

/**
 * three sets `createInterpolant` on every track (KeyframeTrack.setInterpolation, used by AnimationAction), but its type
 * declarations leave it out. Called without an argument, the interpolant gets its own result buffer. A quaternion
 * track's interpolant blends spherically.
 */
type SampledTrack = KeyframeTrack & { createInterpolant(): Interpolant };

/**
 * The joint matrices of `clip` at each time in `times` (seconds): result[t][j] moves a vertex of joint `jointNames[j]`
 * from the base pose (the pose the scene's nodes hold) to the clip's pose at that time. A property the clip does not
 * animate keeps its base value. Works on a clone, so the scene (shared by the model cache) is left untouched.
 */
export function sampleClip(scene: Object3D, jointNames: readonly string[], clip: AnimationClip, times: readonly number[]): Matrix4[][] {
  const root = scene.clone(true);
  root.updateMatrixWorld(true);
  const joints = jointNames.map((name) => {
    const joint = root.getObjectByName(name);
    if (!joint) throw new Error(`no joint ${name}`);
    return joint;
  });
  const baseInverse = joints.map((j) => j.matrixWorld.clone().invert());
  const bound = clip.tracks.map((track) => {
    const { nodeName, propertyName } = PropertyBinding.parseTrackName(track.name);
    const node = root.getObjectByName(nodeName);
    if (!node) throw new Error(`clip ${clip.name}: no node ${nodeName}`);
    if (propertyName !== 'position' && propertyName !== 'quaternion' && propertyName !== 'scale') {
      throw new Error(`clip ${clip.name}: ${propertyName} track`);
    }
    const target: Animated = node[propertyName];
    return { target, interpolant: (track as SampledTrack).createInterpolant() };
  });
  return times.map((t) => {
    for (const { target, interpolant } of bound) target.fromArray(interpolant.evaluate(t));
    root.updateMatrixWorld(true);
    return joints.map((j, i) => new Matrix4().multiplyMatrices(j.matrixWorld, baseInverse[i]!));
  });
}

/** VISITOR_ANIM_FRAMES times spread evenly over one loop of the clip, starting at 0 (the end equals the start). */
export function frameTimes(duration: number, frames = VISITOR_ANIM_FRAMES): number[] {
  return Array.from({ length: frames }, (_, f) => (f / frames) * duration);
}

/**
 * Packs joint matrices into float RGBA texel data: clips[c][f][j] goes to row c * frames + f, texels
 * j * TEXELS_PER_JOINT + k for k = 0..2, texel k holding the matrix's row k (x, y, z, translation). Every clip must
 * have the same number of frames and joints.
 */
export function packJointMatrices(clips: readonly (readonly (readonly Matrix4[])[])[]): { data: Float32Array; width: number; height: number } {
  const frames = clips[0]?.length ?? 0;
  const joints = clips[0]?.[0]?.length ?? 0;
  const width = joints * TEXELS_PER_JOINT;
  const height = clips.length * frames;
  const data = new Float32Array(width * height * 4);
  clips.forEach((clip, c) => {
    if (clip.length !== frames) throw new Error('clips differ in frame count');
    clip.forEach((frame, f) => {
      if (frame.length !== joints) throw new Error('frames differ in joint count');
      frame.forEach((m, j) => {
        const e = m.elements;
        for (let k = 0; k < TEXELS_PER_JOINT; k++) {
          // three stores matrices column-major: row k is elements k, 4 + k, 8 + k, 12 + k.
          data.set([e[k]!, e[4 + k]!, e[8 + k]!, e[12 + k]!], (((c * frames + f) * width + j * TEXELS_PER_JOINT + k) * 4));
        }
      });
    });
  });
  return { data, width, height };
}

/**
 * How far one walk cycle carries the figure (model units), so the cycle can be played at the speed the figure moves
 * and its feet do not slide. Each leg swings around x; the point on the ground under its hip in the base pose moves
 * along z by the swing's range. Over one cycle each foot is planted once and moves back by that range while it carries
 * the body, so the body travels twice the range. Sampled at `samples` evenly spaced times. Throws when the legs do not
 * move, as the cycle would have no length.
 */
export function walkCycleLength(scene: Object3D, jointNames: readonly string[], walk: AnimationClip, samples = 120): number {
  const root = scene.clone(true);
  root.updateMatrixWorld(true);
  const p = new Vector3();
  let range = 0;
  for (const leg of VISITOR_LEG_JOINTS) {
    const j = jointNames.indexOf(leg);
    const node = root.getObjectByName(leg);
    if (j < 0 || !node) throw new Error(`no leg joint ${leg}`);
    const hip = node.getWorldPosition(new Vector3());
    const ground = new Vector3(hip.x, 0, hip.z);
    let min = Infinity;
    let max = -Infinity;
    for (const frame of sampleClip(scene, jointNames, walk, frameTimes(walk.duration, samples))) {
      const z = p.copy(ground).applyMatrix4(frame[j]!).z;
      min = Math.min(min, z);
      max = Math.max(max, z);
    }
    range = Math.max(range, max - min);
  }
  // A clip that does not swing the legs would make the walk phase advance by step / 0.
  if (!(range > 0)) throw new Error(`clip ${walk.name} does not move the legs`);
  return 2 * range;
}

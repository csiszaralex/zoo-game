import { Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import type { FidgetPose } from './fidget';

// Turns the bones of an animal's tail, ears and neck on top of what its clip does (fidget.ts gives the angles).

/** A bone turned on top of its clip. */
interface Limb {
  bone: Object3D;
  /** The axes it turns around, in its parent's space: `side` for the turn to a side or a twitch, `down` to lower the head. */
  side: Vector3;
  down: Vector3;
  /** Its rotation from the clip, and the one last written over it. */
  base: Quaternion;
  written: Quaternion;
}

export interface Limbs {
  tail: Limb[];
  ears: [Limb[], Limb[]];
  /** The neck's bones and the head, which share a turn. */
  neck: Limb[];
}

const X = new Vector3(1, 0, 0);
const UP = new Vector3(0, 1, 0);

/** The bones that move, by their names in the Meshy rigs (GLTFLoader drops the dots: `ear.L_01` is `earL_01`); an ear only by its first bone. */
export function limbBones(model: Object3D): { tail: Object3D[]; ears: [Object3D[], Object3D[]]; neck: Object3D[] } {
  const tail: Object3D[] = [];
  const ears: [Object3D[], Object3D[]] = [[], []];
  const neck: Object3D[] = [];
  model.traverse((o) => {
    if (o.name.startsWith('tail')) tail.push(o);
    else if (/^(neck.*|head)$/.test(o.name)) neck.push(o);
    else if (/^ear[LR]/.test(o.name) && !o.parent?.name.startsWith('ear')) ears[o.name.startsWith('earL') ? 0 : 1].push(o);
  });
  return { tail, ears, neck };
}

/** The limbs of a model, with their axes taken from the pose it stands in now: call it once its idle clip has been applied. */
export function findLimbs(model: Object3D): Limbs {
  model.updateWorldMatrix(true, true);
  const toModel = new Matrix4().copy(model.matrixWorld).invert();
  const placeOf = (o: Object3D) => new Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(toModel);
  const limb = (bone: Object3D, side: Vector3): Limb => {
    // Directions of the model in the parent's space.
    const toParent = new Matrix4().copy(bone.parent!.matrixWorld).invert().multiply(model.matrixWorld);
    return {
      bone,
      side: side.clone().transformDirection(toParent),
      down: X.clone().transformDirection(toParent),
      base: bone.quaternion.clone(),
      written: new Quaternion(0, 0, 0, 0),
    };
  };
  const { tail, ears, neck } = limbBones(model);
  // The models face +z. A tail swings to the side around the axis square to both the tail and the side: around the vertical
  // when it stands out behind, around the body's length when it hangs.
  const root = tail[0];
  const tip = tail.at(-1);
  const along = root && tip && tip !== root ? placeOf(tip).sub(placeOf(root)) : new Vector3(0, 0, -1);
  const swing = along.cross(X).normalize();
  if (swing.lengthSq() === 0) swing.copy(UP);
  return {
    tail: tail.map((b) => limb(b, swing)),
    ears: [ears[0].map((b) => limb(b, X)), ears[1].map((b) => limb(b, X))],
    neck: neck.map((b) => limb(b, UP)),
  };
}

const turn = new Quaternion();

/**
 * Turns one bone. Call after each update of the mixer. The mixer writes a bone only when its clip moves it, so a bone still
 * as written here last time keeps its older clip rotation as the base; otherwise the turns would add up.
 */
function pose({ bone, side, down, base, written }: Limb, sideAngle: number, downAngle: number): void {
  if (!bone.quaternion.equals(written)) base.copy(bone.quaternion);
  bone.quaternion.copy(base);
  if (downAngle !== 0) bone.quaternion.premultiply(turn.setFromAxisAngle(down, downAngle));
  if (sideAngle !== 0) bone.quaternion.premultiply(turn.setFromAxisAngle(side, sideAngle));
  written.copy(bone.quaternion);
}

export function poseLimbs({ tail, ears, neck }: Limbs, f: FidgetPose): void {
  // Each bone turns with the ones before it, so sharing the angle bends a tail or a neck along its length.
  for (const l of tail) pose(l, f.tail / tail.length, 0);
  for (const l of neck) pose(l, f.yaw / neck.length, f.pitch / neck.length);
  for (const l of ears[0]) pose(l, f.ears[0], 0);
  for (const l of ears[1]) pose(l, f.ears[1], 0);
}

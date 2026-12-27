// Some Meshy models have a few triangles between their left and right feet, which stretch into a band when the animal walks.
import type { Accessor, Document } from '@gltf-transform/core';

/** What is left of a band on a foot sticks out toward the other one: it is pushed back to this share of the foot's distance from the middle. */
const INNER_EDGE = 0.5;

/** The side of a leg's bone by its name in the Meshy rigs: `frontToe.L` is on the left. Undefined for every other bone. */
const legSide = (bone: string): string | undefined => /^(?:front|rear).*\.([LR])/.exec(bone)?.[1];
const isFoot = (bone: string): boolean => /(?:Toe|Foot)\./.test(bone);

interface Skin {
  position: Accessor;
  joints: Accessor;
  weights: Accessor;
  bones: readonly string[];
}

/** The bones that move the vertex, and how much. */
const pulls = ({ joints, weights, bones }: Skin, vertex: number): [bone: string, weight: number][] => {
  const joint = joints.getElement(vertex, []);
  return weights.getElement(vertex, []).map((w, i) => [bones[joint[i]!] ?? '', w]);
};

/** The side of the foot whose bone moves the vertex the most; undefined when that is another bone. */
function footSide(skin: Skin, vertex: number): string | undefined {
  const [bone] = pulls(skin, vertex).reduce((most, p) => (p[1] > most[1] ? p : most));
  return isFoot(bone) ? legSide(bone) : undefined;
}

/** Takes out the triangles that have corners on the feet of both sides, smooths their stumps, and tells how many there were. */
export function separateFeet(doc: Document): number {
  const bones = doc.getRoot().listSkins()[0]?.listJoints().map((j) => j.getName()) ?? [];
  let total = 0;
  for (const primitive of doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives())) {
    const [position, joints, weights] = ['POSITION', 'JOINTS_0', 'WEIGHTS_0'].map((name) => primitive.getAttribute(name));
    const indices = primitive.getIndices();
    if (!position || !joints || !weights || !indices) continue;
    const skin: Skin = { position, joints, weights, bones };
    const sides = Array.from({ length: position.getCount() }, (_, v) => footSide(skin, v));
    const all = indices.getArray()!;
    const kept: number[] = [];
    for (let i = 0; i < all.length; i += 3) {
      const triangle = [all[i]!, all[i + 1]!, all[i + 2]!];
      const met = new Set(triangle.map((v) => sides[v]));
      if (!met.has('L') || !met.has('R')) kept.push(...triangle);
    }
    if (kept.length === all.length) continue;
    total += (all.length - kept.length) / 3;
    indices.setArray(all instanceof Uint32Array ? new Uint32Array(kept) : new Uint16Array(kept));
    for (const side of ['L', 'R']) smoothStumps(skin, side, sides.flatMap((s, v) => (s === side ? [v] : [])));
  }
  return total;
}

/**
 * The corners of one foot that the other leg pulls along, or that are too near the middle (x = 0): they go back to the foot's
 * inner edge, and move with the nearest corner that belongs to this foot alone.
 */
function smoothStumps(skin: Skin, side: string, foot: readonly number[]): void {
  const at = (v: number) => skin.position.getElement(v, [0, 0, 0] as [number, number, number]);
  const edge = (foot.reduce((sum, v) => sum + at(v)[0], 0) / foot.length) * INNER_EDGE;
  const inside = (v: number) => at(v)[0] / edge < 1;
  const pulled = (v: number) => pulls(skin, v).some(([bone, w]) => w > 0 && (legSide(bone) ?? side) !== side);
  const stumps = foot.filter((v) => inside(v) || pulled(v));
  const own = foot.filter((v) => !stumps.includes(v));
  for (const v of stumps) {
    const [x, y, z] = at(v);
    const place: [number, number, number] = [inside(v) ? edge : x, y, z];
    const distance = (o: number) => Math.hypot(...at(o).map((c, i) => c - place[i]!));
    const nearest = own.reduce((best, o) => (distance(o) < distance(best) ? o : best));
    skin.position.setElement(v, place);
    skin.joints.setElement(v, skin.joints.getElement(nearest, []));
    skin.weights.setElement(v, skin.weights.getElement(nearest, []));
  }
}

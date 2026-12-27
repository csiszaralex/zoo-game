import {
  BufferAttribute,
  Color,
  Mesh,
  Vector3,
  type BufferGeometry,
  type InterleavedBufferAttribute,
  type MeshStandardMaterial,
  type Object3D,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SNOW, type PropLook } from './season';

/** A face whose normal points up at least this much (its y) carries snow. */
const SNOW_NORMAL_Y = 0.35;

/** A plain Float32 copy of an attribute, so attributes stored differently (interleaved, other types) merge. */
function toFloat32(attr: BufferAttribute | InterleavedBufferAttribute): BufferAttribute {
  const out = new Float32Array(attr.count * attr.itemSize);
  for (let i = 0; i < attr.count; i++) for (let k = 0; k < attr.itemSize; k++) out[i * attr.itemSize + k] = attr.getComponent(i, k);
  return new BufferAttribute(out, attr.itemSize);
}

/**
 * A prop model as one geometry: every mesh of the file with its node transform applied and its material color
 * written into a color attribute (times the mesh's own vertex colors, into which the import bakes the Fantasy Town
 * color map, tools/models/import-props.ts), merged, so a prop kind is one InstancedMesh with one draw call per pass.
 * Every other attribute is dropped, except those named in `keep` (as plain floats; every mesh must have them).
 * `look` dresses the prop `kind` for a season (PropLook).
 * Throws on what the bake would silently lose: a textured material, a mesh with several materials, or a mirrored node
 * (a negative determinant would turn the faces inside out).
 */
export function mergedProp(scene: Object3D, keep: readonly string[] = [], look?: PropLook & { kind: string }): BufferGeometry {
  scene.updateMatrixWorld(true);
  const parts: BufferGeometry[] = [];
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    if (Array.isArray(o.material)) throw new Error(`prop mesh ${o.name} has several materials`);
    const material = o.material as MeshStandardMaterial;
    if (material.map) throw new Error(`prop mesh ${o.name} has a texture`);
    if (o.matrixWorld.determinant() < 0) throw new Error(`prop mesh ${o.name} is mirrored`);
    const g = (o.geometry as BufferGeometry).clone();
    const own = g.getAttribute('color') as BufferAttribute | InterleavedBufferAttribute | undefined;
    for (const name of Object.keys(g.attributes)) {
      if (name === 'position' || name === 'normal' || keep.includes(name)) g.setAttribute(name, toFloat32(g.getAttribute(name)));
      else g.deleteAttribute(name);
    }
    g.applyMatrix4(o.matrixWorld);
    const leaf = material.name.startsWith('leafs') ? look?.leaves[look.kind] : material.name === 'grass' ? look?.grass : undefined;
    const c = leaf ? new Color(leaf) : material.color;
    const snow = new Color(SNOW);
    const normal = g.getAttribute('normal');
    const n = g.getAttribute('position').count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      if (look?.snow && normal.getY(i) >= SNOW_NORMAL_Y) {
        colors.set([snow.r, snow.g, snow.b], i * 3);
        continue;
      }
      // getX/Y/Z read a normalized integer color attribute as 0..1 too.
      const [r, gr, b] = own ? [own.getX(i), own.getY(i), own.getZ(i)] : [1, 1, 1];
      colors.set([c.r * r, c.g * gr, c.b * b], i * 3);
    }
    g.setAttribute('color', new BufferAttribute(colors, 3));
    parts.push(g);
  });
  const indexed = parts.every((g) => g.index !== null);
  const merged = mergeGeometries(indexed ? parts : parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  for (const g of parts) g.dispose();
  if (!merged) throw new Error('prop meshes could not be merged');
  return merged;
}

/** Vertices up to this high above the ground (glTF units) make up a prop's foot (measureProp). */
export const FOOT_HEIGHT = 0.3;
/** The compressed files round a height by up to this much, and several props have corners exactly at FOOT_HEIGHT. */
const HEIGHT_ROUNDING = 0.001;

/**
 * The raw numbers of a PROPS row (src/render/props.ts) from a loaded prop file. In the Nature Kit y = 0 is the
 * ground, and every base reaches a little below it (to y = -0.05) so it never floats. `rawHeight` is the highest y.
 * `rawRadius` is the radius of the prop's foot around its origin: the farthest horizontal distance of a vertex at
 * most FOOT_HEIGHT high, so a tree's foot is about its trunk and its canopy may reach beyond it, while a bush or a
 * rock is measured whole.
 */
export function measureProp(scene: Object3D): { rawRadius: number; rawHeight: number } {
  scene.updateMatrixWorld(true);
  let rawRadius = 0;
  let rawHeight = -Infinity;
  const v = new Vector3();
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const pos = (o.geometry as BufferGeometry).getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      rawHeight = Math.max(rawHeight, v.y);
      if (v.y <= FOOT_HEIGHT + HEIGHT_ROUNDING) rawRadius = Math.max(rawRadius, Math.hypot(v.x, v.z));
    }
  });
  return { rawRadius, rawHeight };
}

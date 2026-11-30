import { BufferAttribute, BufferGeometry, MeshStandardMaterial, SkinnedMesh, type Color, type Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

/** Texture slots of a MeshStandardMaterial; parts may only be merged when each slot holds the same texture. */
const TEXTURE_SLOTS = [
  'map',
  'lightMap',
  'aoMap',
  'emissiveMap',
  'bumpMap',
  'normalMap',
  'displacementMap',
  'roughnessMap',
  'metalnessMap',
  'alphaMap',
  'envMap',
] as const satisfies readonly (keyof MeshStandardMaterial)[];

function skinnedParts(root: Object3D): SkinnedMesh[] {
  const parts: SkinnedMesh[] = [];
  root.traverse((o) => {
    if (o instanceof SkinnedMesh) parts.push(o);
  });
  return parts;
}

function standardMaterial(part: SkinnedMesh, label: string): MeshStandardMaterial {
  const m: unknown = part.material;
  if (!(m instanceof MeshStandardMaterial)) throw new Error(`${label}: part ${part.name} needs a single MeshStandardMaterial`);
  return m;
}

/** The first property in which material `b` differs from `a` in a way a baked vertex color cannot express. */
function materialDifference(a: MeshStandardMaterial, b: MeshStandardMaterial): string | null {
  if (a.metalness !== b.metalness) return 'metalness';
  if (a.roughness !== b.roughness) return 'roughness';
  for (const slot of TEXTURE_SLOTS) if (a[slot] !== b[slot]) return `texture (${slot})`;
  if (!a.emissive.equals(b.emissive) || a.emissiveIntensity !== b.emissiveIntensity) return 'emissive';
  if (a.side !== b.side) return 'side';
  if (a.transparent !== b.transparent || a.opacity !== b.opacity || a.alphaTest !== b.alphaTest) return 'transparency';
  if (a.flatShading !== b.flatShading) return 'flatShading';
  return null;
}

/**
 * The part's geometry with its material color baked into a three-component `color` attribute:
 * material color times the existing vertex color when the part has one (the same product the shader
 * forms with vertexColors on). Both are linear, so the product is too. The other attributes are shared
 * with the source; mergeGeometries copies them anyway.
 */
function bakedGeometry(part: SkinnedMesh, color: Color): BufferGeometry {
  const src = part.geometry;
  const g = new BufferGeometry();
  for (const [name, attr] of Object.entries(src.attributes)) if (name !== 'color') g.setAttribute(name, attr);
  g.setIndex(src.index);
  const existing = src.getAttribute('color');
  const n = src.getAttribute('position').count;
  const baked = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    baked[i * 3] = color.r * (existing ? existing.getX(i) : 1);
    baked[i * 3 + 1] = color.g * (existing ? existing.getY(i) : 1);
    baked[i * 3 + 2] = color.b * (existing ? existing.getZ(i) : 1);
  }
  g.setAttribute('color', new BufferAttribute(baked, 3));
  return g;
}

/**
 * A copy of `source` in which every SkinnedMesh part is merged into one SkinnedMesh, so the model is one
 * draw call (per render pass) instead of one per part. GLTFLoader turns a glTF mesh with several primitives
 * into a Group of SkinnedMesh siblings that share one Skeleton; the parts must have that shape and differ
 * only in material color, which is baked into vertex colors of the single merged material. Throws instead
 * of merging when the parts differ in anything else. `source` is left untouched: the copy has its own bones
 * (SkeletonUtils.clone), and the merged mesh uses them with the parts' bind matrix.
 */
export function mergeSkinnedParts(source: Object3D, label = source.name): Object3D {
  const sourceParts = skinnedParts(source);
  const first = sourceParts[0];
  if (!first) throw new Error(`${label}: no skinned mesh to merge`);
  const firstMaterial = standardMaterial(first, label);
  for (const part of sourceParts) {
    if (part.skeleton !== first.skeleton) throw new Error(`${label}: part ${part.name} has its own skeleton`);
    const sameTransform =
      part.position.equals(first.position) && part.quaternion.equals(first.quaternion) && part.scale.equals(first.scale);
    if (part.parent !== first.parent || !sameTransform) {
      throw new Error(`${label}: part ${part.name} is not a sibling with the same transform`);
    }
    if (!part.bindMatrix.equals(first.bindMatrix) || part.bindMode !== first.bindMode) {
      throw new Error(`${label}: part ${part.name} has a different bind matrix or mode`);
    }
    if (Object.keys(part.geometry.morphAttributes).length > 0) throw new Error(`${label}: part ${part.name} has morph targets`);
    const diff = materialDifference(firstMaterial, standardMaterial(part, label));
    if (diff) throw new Error(`${label}: cannot merge part ${part.name}, its material differs in ${diff}`);
  }

  const root = cloneSkinned(source);
  // Object3D.clone shares geometry and material with the source, so the parts were checked above.
  const parts = skinnedParts(root);
  const geometry = mergeGeometries(parts.map((p) => bakedGeometry(p, standardMaterial(p, label).color)));
  if (!geometry) throw new Error(`${label}: the part geometries have incompatible attributes`);

  const material = firstMaterial.clone();
  material.color.setRGB(1, 1, 1);
  material.vertexColors = true;

  const clonedFirst = parts[0];
  if (!clonedFirst?.parent) throw new Error(`${label}: cloned part has no parent`);
  const merged = new SkinnedMesh(geometry, material);
  merged.name = clonedFirst.name;
  merged.position.copy(clonedFirst.position);
  merged.quaternion.copy(clonedFirst.quaternion);
  merged.scale.copy(clonedFirst.scale);
  merged.bindMode = clonedFirst.bindMode;
  merged.bind(clonedFirst.skeleton, clonedFirst.bindMatrix);
  clonedFirst.parent.add(merged);
  for (const p of parts) p.removeFromParent();
  return root;
}

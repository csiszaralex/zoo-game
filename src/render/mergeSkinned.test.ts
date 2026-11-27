import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  Bone,
  BoxGeometry,
  BufferAttribute,
  Group,
  Matrix4,
  MeshStandardMaterial,
  Skeleton,
  SkinnedMesh,
  Texture,
  type BufferGeometry,
  type Object3D,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { mergeSkinnedParts } from './mergeSkinned';
import { MODELS } from './models';

const METALNESS = 0.4;
const ROUGHNESS = 0.415087;

function skinnedGeometry(): BufferGeometry {
  const g = new BoxGeometry(1, 1, 1);
  const n = g.getAttribute('position').count;
  const indices = new Uint16Array(n * 4);
  const weights = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) weights[i * 4] = 1;
  g.setAttribute('skinIndex', new BufferAttribute(indices, 4));
  g.setAttribute('skinWeight', new BufferAttribute(weights, 4));
  return g;
}

function material(r: number, g: number, b: number): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ metalness: METALNESS, roughness: ROUGHNESS });
  m.color.setRGB(r, g, b);
  return m;
}

/** A GLTFLoader-shaped model: root > bone, and root > group of SkinnedMesh parts sharing one Skeleton. */
function model(materials: MeshStandardMaterial[], bindMatrix = new Matrix4()): { root: Group; parts: SkinnedMesh[]; bone: Bone } {
  const root = new Group();
  const bone = new Bone();
  bone.name = 'Root';
  root.add(bone);
  const skeleton = new Skeleton([bone]);
  const group = new Group();
  root.add(group);
  const parts = materials.map((m, i) => {
    const part = new SkinnedMesh(skinnedGeometry(), m);
    part.name = `part${i}`;
    part.bind(skeleton, bindMatrix);
    group.add(part);
    return part;
  });
  return { root, parts, bone };
}

function skinned(root: Object3D): SkinnedMesh[] {
  const out: SkinnedMesh[] = [];
  root.traverse((o) => {
    if (o instanceof SkinnedMesh) out.push(o);
  });
  return out;
}

describe('mergeSkinnedParts', () => {
  it('merges every skinned part into one skinned mesh that keeps the skeleton and bind matrix', () => {
    const bindMatrix = new Matrix4().makeTranslation(0, 2, 0);
    const { root, bone } = model([material(1, 0, 0), material(0, 1, 0), material(0, 0, 1)], bindMatrix);
    const merged = mergeSkinnedParts(root, 'test');

    const meshes = skinned(merged);
    expect(meshes).toHaveLength(1);
    const mesh = meshes[0]!;
    // The copy's own bone, found in the merged tree, drives the merged mesh.
    const mergedBone = merged.getObjectByName('Root');
    expect(mergedBone).toBeInstanceOf(Bone);
    expect(mergedBone).not.toBe(bone);
    expect(mesh.skeleton.bones).toEqual([mergedBone]);
    expect(mesh.bindMatrix.equals(bindMatrix)).toBe(true);
    expect(mesh.bindMatrixInverse.equals(bindMatrix.clone().invert())).toBe(true);
    // The source keeps its three parts.
    expect(skinned(root)).toHaveLength(3);
  });

  it("bakes each part's material color into the vertex colors, multiplied by existing vertex colors", () => {
    const { root, parts } = model([material(0.5, 0.25, 1), material(1, 0.5, 0.2)]);
    const second = parts[1]!.geometry;
    const n = second.getAttribute('position').count;
    second.setAttribute('color', new BufferAttribute(new Float32Array(n * 4).fill(0.5), 4));

    const mesh = skinned(mergeSkinnedParts(root, 'test'))[0]!;
    const color = mesh.geometry.getAttribute('color');
    expect(color.itemSize).toBe(3);
    const firstCount = parts[0]!.geometry.getAttribute('position').count;
    for (const i of [0, firstCount - 1]) {
      expect([color.getX(i), color.getY(i), color.getZ(i)]).toEqual([0.5, 0.25, 1]);
    }
    for (const i of [firstCount, firstCount + n - 1]) {
      expect(color.getX(i)).toBeCloseTo(0.5);
      expect(color.getY(i)).toBeCloseTo(0.25);
      expect(color.getZ(i)).toBeCloseTo(0.1);
    }
    const mat = mesh.material as MeshStandardMaterial;
    expect(mat).toBeInstanceOf(MeshStandardMaterial);
    expect(mat.vertexColors).toBe(true);
    expect(mat.color.getHex()).toBe(0xffffff);
    expect(mat.metalness).toBe(METALNESS);
    expect(mat.roughness).toBe(ROUGHNESS);
  });

  it('throws when parts differ in metalness, roughness or texture', () => {
    const metal = material(1, 1, 1);
    metal.metalness = 0.9;
    expect(() => mergeSkinnedParts(model([material(1, 1, 1), metal]).root, 'test')).toThrow(/metalness/);

    const rough = material(1, 1, 1);
    rough.roughness = 0.9;
    expect(() => mergeSkinnedParts(model([material(1, 1, 1), rough]).root, 'test')).toThrow(/roughness/);

    const textured = material(1, 1, 1);
    textured.map = new Texture();
    expect(() => mergeSkinnedParts(model([material(1, 1, 1), textured]).root, 'test')).toThrow(/texture/);
  });

  it('keeps the total vertex and index count', () => {
    const { root, parts } = model([material(1, 0, 0), material(0, 1, 0), material(0, 0, 1)]);
    const vertices = parts.reduce((s, p) => s + p.geometry.getAttribute('position').count, 0);
    const indices = parts.reduce((s, p) => s + (p.geometry.index?.count ?? 0), 0);

    const geometry = skinned(mergeSkinnedParts(root, 'test'))[0]!.geometry;
    expect(geometry.getAttribute('position').count).toBe(vertices);
    expect(geometry.getAttribute('skinIndex').count).toBe(vertices);
    expect(geometry.index?.count).toBe(indices);
  });

  it('merges every model file in MODELS into one skinned mesh with all its vertices', async () => {
    for (const [key, def] of Object.entries(MODELS)) {
      const buf = readFileSync(join(process.cwd(), 'public', def.url));
      const gltf = await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
      const parts = skinned(gltf.scene);
      expect(parts.length, key).toBeGreaterThan(1);
      const vertices = parts.reduce((s, p) => s + p.geometry.getAttribute('position').count, 0);

      const meshes = skinned(mergeSkinnedParts(gltf.scene, key));
      expect(meshes, key).toHaveLength(1);
      expect(meshes[0]!.geometry.getAttribute('position').count, key).toBe(vertices);
    }
  });
});

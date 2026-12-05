import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BoxGeometry, BufferAttribute, Group, Mesh, MeshStandardMaterial, Texture } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { mergedProp } from './propGeometry';
import { PROPS } from './props';

const PUBLIC_DIR = join(process.cwd(), 'public');

describe('mergedProp', () => {
  it('merges every prop file into one geometry with vertex colors', async () => {
    for (const [kind, def] of Object.entries(PROPS)) {
      const buf = readFileSync(join(PUBLIC_DIR, def.url));
      const gltf = await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, '');
      const g = mergedProp(gltf.scene);
      expect(Object.keys(g.attributes).sort(), kind).toEqual(['color', 'normal', 'position']);
      expect(g.getAttribute('color').count, kind).toBe(g.getAttribute('position').count);
    }
  });

  it('writes each mesh material color into its vertices', () => {
    const red = new MeshStandardMaterial({ color: '#ff0000' });
    const blue = new MeshStandardMaterial({ color: '#0000ff' });
    const scene = new Group();
    scene.add(new Mesh(new BoxGeometry(), red), new Mesh(new BoxGeometry(), blue));
    const g = mergedProp(scene);
    const color = g.getAttribute('color');
    const perBox = new BoxGeometry().getAttribute('position').count;
    expect([color.getX(0), color.getY(0), color.getZ(0)]).toEqual([red.color.r, red.color.g, red.color.b]);
    expect([color.getX(perBox), color.getY(perBox), color.getZ(perBox)]).toEqual([blue.color.r, blue.color.g, blue.color.b]);
  });

  it('multiplies the vertex colors of a mesh by its material color', () => {
    const box = new BoxGeometry();
    const n = box.getAttribute('position').count;
    box.setAttribute('color', new BufferAttribute(new Float32Array(n * 3).fill(0.5), 3));
    const g = mergedProp(new Group().add(new Mesh(box, new MeshStandardMaterial({ color: '#ffffff', vertexColors: true }))));
    const color = g.getAttribute('color');
    expect([color.getX(0), color.getY(0), color.getZ(0)]).toEqual([0.5, 0.5, 0.5]);
  });

  it('refuses a textured, multi-material or mirrored mesh', () => {
    const one = (mesh: Mesh) => new Group().add(mesh);
    expect(() => mergedProp(one(new Mesh(new BoxGeometry(), new MeshStandardMaterial({ map: new Texture() }))))).toThrow(/texture/);
    expect(() => mergedProp(one(new Mesh(new BoxGeometry(), [new MeshStandardMaterial(), new MeshStandardMaterial()])))).toThrow(/several materials/);
    const mirrored = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    mirrored.scale.set(-1, 1, 1);
    expect(() => mergedProp(one(mirrored))).toThrow(/mirrored/);
  });
});

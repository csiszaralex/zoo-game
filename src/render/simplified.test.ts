import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { BufferAttribute, BufferGeometry } from 'three';
import { expect, it } from 'vitest';
import { MODELS } from './models';
import { SIMPLE_TRIANGLES, pickShape, twoShapes } from './simplified';

async function geometryOf(url: string): Promise<BufferGeometry> {
  const doc = await new NodeIO().read(join(process.cwd(), 'public', url));
  const [primitive] = doc.getRoot().listMeshes()[0]!.listPrimitives();
  const position = primitive!.getAttribute('POSITION')!;
  const uv = primitive!.getAttribute('TEXCOORD_0')!;
  return new BufferGeometry()
    .setAttribute('uv', new BufferAttribute(new Float32Array(uv.getArray()!), 2))
    .setAttribute('position', new BufferAttribute(new Float32Array(position.getArray()!), 3))
    .setIndex(new BufferAttribute(new Uint16Array(primitive!.getIndices()!.getArray()!), 1));
}

/** The size of the box around the vertices that `count` indices from `start` use. */
function sizeOf(g: BufferGeometry, start: number, count: number): number[] {
  const p = g.getAttribute('position');
  const used = Array.from({ length: count }, (_, i) => g.index!.getX(start + i));
  return ([(i: number) => p.getX(i), (i: number) => p.getY(i), (i: number) => p.getZ(i)] as const).map((at) => {
    const values = used.map(at);
    return Math.max(...values) - Math.min(...values);
  });
}

it('every animal has a simpler shape of nearly the same size, and its own is unchanged', async () => {
  for (const [name, { url }] of Object.entries(MODELS)) {
    const source = await geometryOf(url);
    const before = [...source.index!.array];
    const { geometry, full, simple } = await twoShapes(source);
    expect([...source.index!.array], name).toEqual(before);
    expect(Array.from(geometry.index!.array).slice(0, full), name).toEqual(before);
    expect(simple / 3, name).toBeLessThanOrEqual(SIMPLE_TRIANGLES * 1.1);
    const whole = sizeOf(geometry, 0, full);
    const longest = Math.max(...whole);
    sizeOf(geometry, full, simple).forEach((s, axis) => expect(Math.abs(s - whole[axis]!), `${name}, axis ${axis}`).toBeLessThan(longest * 0.04));
  }
});

it('is made once per geometry, and the draw range picks one of the two', async () => {
  const source = await geometryOf(MODELS.zebra!.url);
  const shapes = await twoShapes(source);
  expect(await twoShapes(source)).toBe(shapes);
  pickShape(shapes, true);
  expect(shapes.geometry.drawRange).toEqual({ start: shapes.full, count: shapes.simple });
  pickShape(shapes, false);
  expect(shapes.geometry.drawRange).toEqual({ start: 0, count: shapes.full });
});

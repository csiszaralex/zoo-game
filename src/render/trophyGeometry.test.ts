import { Bone, BoxGeometry, BufferAttribute, Group, Mesh, Skeleton, SkinnedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import { TROPHY_HEIGHT, TROPHY_LENGTH, trophyGeometry } from './trophyGeometry';

const boxOf = (scene: Group) => {
  const { min, max } = trophyGeometry(scene).boundingBox!;
  return { min: min.toArray(), max: max.toArray() };
};

describe('trophyGeometry', () => {
  it('stands a long animal on the middle of its base and fits its length', () => {
    const mesh = new Mesh(new BoxGeometry(1, 1, 4));
    mesh.position.set(3, 5, 7);
    const { min, max } = boxOf(new Group().add(mesh));
    expect(max[2]).toBeCloseTo(TROPHY_LENGTH / 2);
    expect(min[2]).toBeCloseTo(-TROPHY_LENGTH / 2);
    expect(min[1]).toBeCloseTo(0);
    expect(max[1]).toBeCloseTo(TROPHY_LENGTH / 4);
  });

  it('fits the height of a tall one', () => {
    expect(boxOf(new Group().add(new Mesh(new BoxGeometry(1, 4, 1)))).max[1]).toBeCloseTo(TROPHY_HEIGHT);
  });

  it('takes a skinned mesh where its bones put it', () => {
    const geometry = new BoxGeometry(1, 1, 1);
    const n = geometry.getAttribute('position').count;
    geometry.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(n * 4), 4));
    geometry.setAttribute('skinWeight', new BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 === 0 ? 1 : 0)), 4));
    const bone = new Bone();
    const mesh = new SkinnedMesh(geometry);
    mesh.add(bone);
    mesh.bind(new Skeleton([bone]));
    bone.scale.set(1, 1, 4);
    const { max } = boxOf(new Group().add(mesh));
    expect(max[2]).toBeCloseTo(TROPHY_LENGTH / 2);
    expect(max[0]).toBeCloseTo(TROPHY_LENGTH / 8);
  });
});

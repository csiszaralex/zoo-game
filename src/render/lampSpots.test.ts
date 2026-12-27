import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LIGHTS, lampSpots } from './lampSpots';
import { PROPS } from './props';

interface GltfNode {
  name?: string;
  translation?: number[];
}

/** The parts put together into a prop: the nodes right under its scene, from the file's JSON chunk. */
function partsOf(kind: string): GltfNode[] {
  const file = readFileSync(`public/props/${kind}.glb`);
  const { nodes, scenes } = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12))) as { nodes: GltfNode[]; scenes: { nodes: number[] }[] };
  return scenes[0]!.nodes.map((i) => nodes[i]!);
}

describe('LIGHTS', () => {
  it('has a light at every lantern put together into a prop, and only there', () => {
    const built = readdirSync('public/props')
      .map((f) => f.replace('.glb', ''))
      .filter((kind) => kind !== 'lantern')
      .flatMap((kind) => partsOf(kind).filter((n) => n.name === 'lantern' && n.translation).map((n) => `${kind} ${n.translation![0]!.toFixed(2)} ${n.translation![2]!.toFixed(2)}`));
    // The lights without a height only light the ground: a door or a passage.
    const lit = ['drink-stand', 'pizzeria', 'bookshop', 'main-building-2', 'main-building-3', 'main-building-4'].flatMap((kind) => LIGHTS[kind]!.filter((l) => l.y !== undefined).map((l) => `${kind} ${l.x.toFixed(2)} ${l.z.toFixed(2)}`));
    expect(built.sort()).toEqual(lit.sort());
  });

  it('names prop kinds only', () => {
    expect(Object.keys(LIGHTS).filter((kind) => !PROPS[kind])).toEqual([]);
  });
});

it('lampSpots turns and scales a light with its prop, and lights the entrance in an empty park', () => {
  expect(lampSpots(new Map())).toHaveLength(1);
  const [, spot] = lampSpots(new Map([['drink-stand', [{ pos: [10, 1, 20], rotY: Math.PI / 2, scale: 0.5 }]]]));
  // A quarter turn takes +z to +x and +x to -z.
  expect(spot!.x).toBeCloseTo(10.19);
  expect(spot!.z).toBeCloseTo(19.8);
  expect(spot!.y).toBeCloseTo(1.7);
});

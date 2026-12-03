import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Matrix4, Mesh, Vector3, type AnimationClip, type BufferGeometry, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { PROPS, VISITOR_PROPS } from './props';
import {
  IDLE_CLIP,
  TEXELS_PER_JOINT,
  VISITOR_CLIPS,
  LOADED_VISITOR_JOINT_ATTRIBUTE,
  WALK_CLIP,
  frameTimes,
  packJointMatrices,
  sampleClip,
  visitorJointNames,
  walkCycleLength,
} from './visitorAnimation';

const PUBLIC_DIR = join(process.cwd(), 'public');

async function load(kind: string): Promise<{ scene: Object3D; animations: AnimationClip[] }> {
  const buf = readFileSync(join(PUBLIC_DIR, PROPS[kind]?.url ?? ''));
  return new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, '');
}

function clip(file: { animations: AnimationClip[] }, name: string): AnimationClip {
  const c = file.animations.find((a) => a.name === name);
  if (!c) throw new Error(`no clip ${name}`);
  return c;
}

/** Each vertex of the file, in scene space, with its joint index. */
function vertices(scene: Object3D): { p: Vector3; joint: number }[] {
  scene.updateMatrixWorld(true);
  const out: { p: Vector3; joint: number }[] = [];
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const g = o.geometry as BufferGeometry;
    const pos = g.getAttribute('position');
    const joint = g.getAttribute(LOADED_VISITOR_JOINT_ATTRIBUTE);
    if (!joint) throw new Error(`mesh ${o.name} without joint attribute`);
    for (let i = 0; i < pos.count; i++) out.push({ p: new Vector3().fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld), joint: joint.getX(i) });
  });
  return out;
}

describe('visitor animation', () => {
  it('every visitor file has its joints, clips and a valid joint index on every vertex', async () => {
    for (const kind of VISITOR_PROPS) {
      const file = await load(kind);
      const names = visitorJointNames(file.scene);
      for (const name of names) expect(file.scene.getObjectByName(name), `${kind} ${name}`).toBeDefined();
      for (const name of VISITOR_CLIPS) expect(clip(file, name).duration, `${kind} ${name}`).toBeGreaterThan(0);
      const vs = vertices(file.scene);
      expect(vs.length, kind).toBeGreaterThan(0);
      for (const v of vs) expect(Number.isInteger(v.joint) && v.joint >= 0 && v.joint < names.length, kind).toBe(true);
    }
  });

  it('the idle clip at frame 0 reproduces the baked pose within 1e-5', async () => {
    for (const kind of VISITOR_PROPS) {
      const file = await load(kind);
      const [frame] = sampleClip(file.scene, visitorJointNames(file.scene), clip(file, 'idle'), [0]);
      let worst = 0;
      for (const { p, joint } of vertices(file.scene)) worst = Math.max(worst, p.clone().applyMatrix4(frame![joint]!).distanceTo(p));
      expect(worst, kind).toBeLessThan(1e-5);
    }
  });

  it('the walk clip swings the legs, and a walk cycle carries the figure forward', async () => {
    for (const kind of VISITOR_PROPS) {
      const file = await load(kind);
      const names = visitorJointNames(file.scene);
      const walk = clip(file, 'walk');
      const frames = sampleClip(file.scene, names, walk, frameTimes(walk.duration));
      const leg = names.indexOf('leg-left');
      expect(frames.some((f) => !f[leg]!.equals(new Matrix4())), kind).toBe(true);
      // Hip about 0.18 units high, legs swinging up to 60 degrees: a cycle is about 4 * 0.18 * sin(60 deg) = 0.61.
      const cycle = walkCycleLength(file.scene, names, walk);
      expect(cycle, kind).toBeGreaterThan(0.4);
      expect(cycle, kind).toBeLessThan(0.8);
    }
  });

  it('refuses a walk cycle of no length (a clip that does not move the legs)', async () => {
    const file = await load(VISITOR_PROPS[0]!);
    // The idle clip turns the torso, arms and head, never the legs.
    expect(() => walkCycleLength(file.scene, visitorJointNames(file.scene), clip(file, 'idle'))).toThrow(/does not move the legs/);
  });

  it('sampling leaves the loaded scene untouched', async () => {
    const file = await load(VISITOR_PROPS[0]!);
    const names = visitorJointNames(file.scene);
    const before = names.map((n) => file.scene.getObjectByName(n)!.matrix.clone());
    const walk = clip(file, 'walk');
    sampleClip(file.scene, names, walk, frameTimes(walk.duration));
    names.forEach((n, i) => expect(file.scene.getObjectByName(n)!.matrix.equals(before[i]!), n).toBe(true));
  });

  it('lists each clip in VISITOR_CLIPS at its own index', () => {
    expect(VISITOR_CLIPS[WALK_CLIP]).toBe('walk');
    expect(VISITOR_CLIPS[IDLE_CLIP]).toBe('idle');
  });
});

describe('packJointMatrices', () => {
  it('puts row k of clip c, frame f, joint j at texel (j * 3 + k, c * frames + f)', () => {
    const m = (seed: number) => new Matrix4().fromArray(Array.from({ length: 16 }, (_, i) => seed * 100 + i));
    const clips = [
      [
        [m(1), m(2)],
        [m(3), m(4)],
      ],
      [
        [m(5), m(6)],
        [m(7), m(8)],
      ],
    ];
    const { data, width, height } = packJointMatrices(clips);
    expect([width, height]).toEqual([2 * TEXELS_PER_JOINT, 4]);
    expect(data.length).toBe(width * height * 4);
    const texel = (x: number, y: number) => Array.from(data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4));
    clips.forEach((frames, c) =>
      frames.forEach((joints, f) =>
        joints.forEach((matrix, j) => {
          for (let k = 0; k < TEXELS_PER_JOINT; k++) {
            const e = matrix.elements;
            expect(texel(j * TEXELS_PER_JOINT + k, c * frames.length + f)).toEqual([e[k], e[4 + k], e[8 + k], e[12 + k]]);
          }
        }),
      ),
    );
  });

  it('throws when clips differ in frame or joint count', () => {
    const one = new Matrix4();
    expect(() => packJointMatrices([[[one]], [[one], [one]]])).toThrow(/frame count/);
    expect(() => packJointMatrices([[[one], [one, one]]])).toThrow(/joint count/);
  });
});

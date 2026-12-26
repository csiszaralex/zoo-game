import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AnimationMixer, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import type { FidgetPose } from './fidget';
import { findLimbs, limbBones, poseLimbs } from './limbs';
import { MODELS } from './models';

/** The model with its bones, standing as its idle clip begins, without its textures (node decodes none). */
async function standing(key: string): Promise<{ scene: Object3D; mixer: AnimationMixer }> {
  const def = MODELS[key]!;
  const buf = readFileSync(join(process.cwd(), 'public', def.url));
  const loader = new GLTFLoader();
  loader.register(() => ({ name: 'NO_TEXTURES', loadTexture: () => Promise.resolve(null) }) as never);
  const gltf = await loader.parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, '');
  const mixer = new AnimationMixer(gltf.scene);
  mixer.clipAction(gltf.animations.find((a) => a.name === def.clips.idle)!).play();
  mixer.update(0);
  return { scene: gltf.scene, mixer };
}
const STILL: FidgetPose = { tail: 0, ears: [0, 0], yaw: 0, pitch: 0 };
const placeOf = (o: Object3D) => o.getWorldPosition(new Vector3());

describe('limbs', () => {
  it('every model has a neck, most of them a tail, and none of them carries a leg', async () => {
    const without: string[] = [];
    for (const key of Object.keys(MODELS)) {
      const { scene } = await standing(key);
      const { tail, neck, ears } = limbBones(scene);
      expect(neck.at(-1)?.name, key).toBe('head');
      if (tail.length === 0) without.push(key);
      expect([0, 1], key).toContain(ears[0].length);
      expect(ears[1], key).toHaveLength(ears[0].length);
      const carried: string[] = [];
      for (const b of [...tail, ...neck]) b.traverse((o) => carried.push(o.name));
      expect(carried.filter((n) => /leg|foot|toe|upr|lwr/i.test(n)), key).toEqual([]);
    }
    expect(without).toEqual(['alpaca', 'flamingo', 'pygmy_hippo']);
  });

  it('swings the tip of every tail sideways, whether it hangs or stands out', async () => {
    for (const key of Object.keys(MODELS)) {
      const { scene } = await standing(key);
      const limbs = findLimbs(scene);
      const tail = limbBones(scene).tail;
      if (tail.length < 2) continue;
      const before = placeOf(tail.at(-1)!);
      poseLimbs(limbs, { ...STILL, tail: 0.1 });
      const moved = placeOf(tail.at(-1)!).sub(before);
      expect(Math.abs(moved.x), key).toBeGreaterThan(0);
      expect(Math.abs(moved.x), key).toBeGreaterThan(Math.hypot(moved.y, moved.z));
    }
  });

  it('a pitch lowers the head, and posing again and again does not add up', async () => {
    const { scene, mixer } = await standing('zebra');
    const limbs = findLimbs(scene);
    const { neck } = limbBones(scene);
    const head = neck.at(-1)!;
    const start = head.quaternion.clone();
    const nose = () => new Vector3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(head.quaternion.clone()).multiply(rest));
    const rest = head.getWorldQuaternion(start.clone()).invert();
    poseLimbs(limbs, { ...STILL, pitch: 0.4 });
    expect(nose().y).toBeLessThan(-0.3);
    const once = head.quaternion.clone();
    for (let i = 0; i < 20; i++) {
      mixer.update(0);
      poseLimbs(limbs, { ...STILL, pitch: 0.4 });
    }
    expect(head.quaternion.angleTo(once)).toBeLessThan(1e-3);
    poseLimbs(limbs, STILL);
    expect(head.quaternion.angleTo(start)).toBeLessThan(1e-3);
  });
});

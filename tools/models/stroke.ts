// Measures how fast a model's walk clip moves its feet, to set WALK_CLIP_RATE (src/render/models.ts).
//
// Usage: pnpm exec tsx tools/models/stroke.ts
//
// The clip is sampled in place (the game moves the animal, the clip does not). Foot vertices are those that come
// within 2% of the model height of the floor. While a foot moves backwards (-z) it pushes the body forwards, so the
// mean backward speed of the foot vertices, scaled to world units, is the ground speed at which the feet would not
// slide. The script prints `walkSpeed / stroke speed` per model. The dog clip models (the clips walkSpeed was tuned
// by eye on) give the reference; a clip set's rate is its models' ratio over the reference median.
import { readFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { AnimationClip, AnimationMixer, SkinnedMesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MODELS, type ClipSetName } from '../../src/render/models';

const SAMPLES = 120;
const VERTEX_SAMPLES = 6000;
const FOOT_BAND = 0.02;

async function strokeSpeed(url: string, walkClip: string): Promise<number> {
  const io = new NodeIO();
  const doc = await io.readBinary(new Uint8Array(readFileSync(`public${url}`)));
  for (const t of doc.getRoot().listTextures()) t.dispose();
  const bare = await io.writeBinary(doc);
  const gltf = await new GLTFLoader().parseAsync(bare.buffer.slice(bare.byteOffset, bare.byteOffset + bare.byteLength) as ArrayBuffer, '');
  const clip = AnimationClip.findByName(gltf.animations, walkClip);
  if (!clip) throw new Error(`${url}: no clip ${walkClip}`);
  let mesh: SkinnedMesh | undefined;
  gltf.scene.traverse((o) => {
    if (o instanceof SkinnedMesh) mesh = o;
  });
  if (!mesh) throw new Error(`${url}: no skinned mesh`);
  const mixer = new AnimationMixer(gltf.scene);
  mixer.clipAction(clip).play();
  const count = mesh.geometry.attributes.position!.count;
  const step = Math.max(1, Math.floor(count / VERTEX_SAMPLES));
  const ys: number[][] = [];
  const zs: number[][] = [];
  let floor = Infinity;
  let top = -Infinity;
  const p = new Vector3();
  for (let i = 0; i < SAMPLES; i++) {
    mixer.setTime((clip.duration * i) / SAMPLES);
    gltf.scene.updateMatrixWorld(true);
    mesh.skeleton.update();
    const y: number[] = [];
    const z: number[] = [];
    for (let v = 0; v < count; v += step) {
      mesh.getVertexPosition(v, p).applyMatrix4(mesh.matrixWorld);
      y.push(p.y);
      z.push(p.z);
      floor = Math.min(floor, p.y);
      top = Math.max(top, p.y);
    }
    ys.push(y);
    zs.push(z);
  }
  const dt = clip.duration / SAMPLES;
  const speeds: number[] = [];
  for (let k = 0; k < ys[0]!.length; k++) {
    if (Math.min(...ys.map((y) => y[k]!)) - floor >= FOOT_BAND * (top - floor)) continue;
    let sum = 0;
    let n = 0;
    for (let i = 0; i < SAMPLES; i++) {
      const a = zs[i]![k]!;
      const b = zs[(i + 1) % SAMPLES]![k]!;
      if (b < a) {
        sum += (a - b) / dt;
        n++;
      }
    }
    if (n) speeds.push(sum / n);
  }
  return median(speeds);
}

function median(a: number[]): number {
  const s = [...a].sort((x, y) => x - y);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

const ratios = new Map<ClipSetName, number[]>();
for (const [id, def] of Object.entries(MODELS)) {
  if (id === 'lion') continue; // hand-made, its own clips
  const ratio = def.walkSpeed / (def.scale * (await strokeSpeed(def.url, def.clips.walk)));
  console.log(`${id.padEnd(15)} ${def.clipSet.padEnd(7)} walkSpeed/stroke ${ratio.toFixed(2)}`);
  ratios.set(def.clipSet, [...(ratios.get(def.clipSet) ?? []), ratio]);
}
const reference = median(ratios.get('dog')!);
console.log(`reference (dog median) ${reference.toFixed(2)}`);
for (const [set, r] of ratios) console.log(`${set.padEnd(7)} rate ${(median(r) / reference).toFixed(2)} (from ${r.map((x) => x.toFixed(2)).join(', ')})`);

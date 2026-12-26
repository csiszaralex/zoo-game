// Prepares the flamingo, the first animal on two legs, for the game: its Meshy model was rigged as a humanoid and animated in
// the web app, so its bones, its place and its clips differ from those of the quadrupeds (tools/meshy/meshy.ts).
import type { Animation, AnimationChannel, Document } from '@gltf-transform/core';
import { NumberKeyframeTrack, QuaternionKeyframeTrack, VectorKeyframeTrack } from 'three';
import { CLIP_SETS } from '../../src/render/models';

/** The names the code that turns the neck looks for (limbBones, src/render/limbs.ts). */
const BONES: Record<string, string> = { 'mixamorig:Head': 'head', 'mixamorig:Neck': 'neck' };

/** The clip the eating is cut from: its lowest part folds the body in half, so only the start of the bend is used. */
const BEND = 'Male_Bend_Over_Pick_Up';
/**
 * The eating clip: `[time, time in BEND]` in seconds. The head goes down, dips three times and comes up again; it ends as it
 * begins, so it can repeat.
 */
const PECKS: readonly (readonly [number, number])[] = [
  [0, 0.7], [0.8, 1.08], [1.1, 1], [1.4, 1.1], [1.75, 1.1], [2.05, 1], [2.35, 1.1], [2.7, 1.1], [2.95, 1.02], [3.2, 1.08], [4, 0.7],
];
const FPS = 30;

/** Renames the neck, moves the origin from the feet to half height (modelHeight, src/render/models.ts), and keeps the three clips the game plays. */
export function prepareFlamingo(doc: Document, height: number): void {
  const root = doc.getRoot();
  for (const node of root.listNodes()) node.setName(BONES[node.getName()] ?? node.getName());

  const scene = root.listScenes()[0]!;
  const middle = doc.createNode('middle').setTranslation([0, -height / 2, 0]);
  for (const child of scene.listChildren()) middle.addChild(child);
  scene.addChild(middle);

  const { walk, idle, eat } = CLIP_SETS.bird;
  const clips = root.listAnimations();
  const bend = clips.find((a) => a.getName() === BEND);
  if (!bend) throw new Error(`no clip ${BEND}`);
  retime(doc, bend, eat);
  for (const clip of clips) {
    if (clip.getName() === walk || clip.getName() === idle) continue;
    for (const part of [...clip.listChannels(), ...clip.listSamplers()]) part.dispose();
    clip.dispose();
  }
}

/** The moment of BEND shown at `t`: eased between the points of PECKS, so the head slows down before it turns back. */
function bendTime(t: number): number {
  const i = Math.max(1, PECKS.findIndex(([at]) => at >= t));
  const [t0, from] = PECKS[i - 1]!;
  const [t1, to] = PECKS[i]!;
  const k = (t - t0) / (t1 - t0);
  return from + (to - from) * k * k * (3 - 2 * k);
}

/** A new clip `name` that plays `source` along bendTime. */
function retime(doc: Document, source: Animation, name: string): void {
  const buffer = doc.getRoot().listBuffers()[0]!;
  const frames = Math.round(PECKS.at(-1)![0] * FPS);
  const times = Float32Array.from({ length: frames + 1 }, (_, i) => i / FPS);
  const input = doc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buffer);
  const clip = doc.createAnimation(name);
  for (const channel of source.listChannels()) {
    const values = sampled(channel, times);
    const type = channel.getSampler()!.getOutput()!.getType();
    const output = doc.createAccessor().setType(type).setArray(values).setBuffer(buffer);
    const sampler = doc.createAnimationSampler().setInput(input).setOutput(output).setInterpolation('LINEAR');
    clip.addSampler(sampler);
    clip.addChannel(doc.createAnimationChannel().setTargetNode(channel.getTargetNode()).setTargetPath(channel.getTargetPath()!).setSampler(sampler));
  }
}

function sampled(channel: AnimationChannel, times: Float32Array): Float32Array<ArrayBuffer> {
  const sampler = channel.getSampler()!;
  const input = [...sampler.getInput()!.getArray()!];
  const output = [...sampler.getOutput()!.getArray()!];
  const path = channel.getTargetPath();
  const Track = path === 'rotation' ? QuaternionKeyframeTrack : path === 'weights' ? NumberKeyframeTrack : VectorKeyframeTrack;
  const interpolant = new Track('sampled', input, output).InterpolantFactoryMethodLinear(new Float32Array(output.length / input.length));
  return Float32Array.from([...times].flatMap((t) => [...(interpolant.evaluate(bendTime(t)) as Float32Array)]));
}

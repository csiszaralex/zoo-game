// How the model files of the game are read and written: small to download, and drawn the same.
import { NodeIO, type AnimationChannel, type Document } from '@gltf-transform/core';
import { EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions';
import { meshopt, prune, textureCompress } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { MODEL_TEXTURE_PX } from '../../src/render/models';

/** WebP quality of the animals' textures, inside the models and beside them (import-texture.ts). */
export const TEXTURE_QUALITY = 85;
/** How far a keyframe may be from the bone's resting place and still count as resting. */
const REST_TOLERANCE = 1e-4;

/** Reads any .glb of the game or of a source, and writes the compressed ones. */
export async function glbIO(): Promise<NodeIO> {
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  return new NodeIO()
    .registerExtensions([EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization])
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
}

function rests(channel: AnimationChannel): boolean {
  const node = channel.getTargetNode();
  const values = channel.getSampler()?.getOutput()?.getArray();
  const path = channel.getTargetPath();
  if (!node || !values || path === 'weights' || path === null) return false;
  const rest = path === 'translation' ? node.getTranslation() : path === 'rotation' ? node.getRotation() : node.getScale();
  return values.every((v, i) => Math.abs(v - rest[i % rest.length]!) <= REST_TOLERANCE);
}

/** Drops the animation channels that only hold a bone where it rests anyway: more than half of them in the Meshy models. */
function dropResting(doc: Document): void {
  for (const clip of doc.getRoot().listAnimations()) {
    for (const channel of clip.listChannels()) {
      if (!rests(channel)) continue;
      const sampler = channel.getSampler();
      channel.dispose();
      if (sampler && !clip.listChannels().some((c) => c.getSampler() === sampler)) sampler.dispose();
    }
  }
}

/** Makes the file small: WebP textures of at most MODEL_TEXTURE_PX, no idle animation channels, and Meshopt compressed numbers. */
export async function compress(doc: Document): Promise<void> {
  dropResting(doc);
  await doc.transform(
    prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', quality: TEXTURE_QUALITY, resize: [MODEL_TEXTURE_PX, MODEL_TEXTURE_PX] }),
    meshopt({ encoder: MeshoptEncoder, level: 'high' }),
  );
}

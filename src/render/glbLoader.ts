import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** Lets a loader read the model files, which are Meshopt compressed (tools/models/glbFile.ts). */
export function readsModelFiles(loader: { setMeshoptDecoder(decoder: typeof MeshoptDecoder): unknown }): void {
  loader.setMeshoptDecoder(MeshoptDecoder);
}

/**
 * The model in the bytes of a compressed .glb file without its textures, which Node cannot decode: for the tools and the tests.
 * The game loads its models by useModelFile.
 */
export function parseGlb(glb: Uint8Array): Promise<GLTF> {
  const loader = new GLTFLoader();
  readsModelFiles(loader);
  // Takes the place of the loader's own part of this name, so no image is ever read.
  loader.register(() => ({ name: 'EXT_texture_webp', loadTexture: () => Promise.resolve(null) }) as never);
  return loader.parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength) as ArrayBuffer, '');
}

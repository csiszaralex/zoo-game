import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { ALL_GENES, ALL_SPECIES, PENDING_MODELS, SPECIES_WITH_MODEL, hasModel } from '../data';
import { CLIP_SETS, MODELS, MODEL_TEXTURE_PX, WALK_CLIP_RATE } from './models';

const PUBLIC_DIR = join(process.cwd(), 'public');

interface GlbJson {
  animations?: { name: string }[];
  textures?: unknown[];
  materials?: { pbrMetallicRoughness?: Record<string, unknown>; normalTexture?: unknown; occlusionTexture?: unknown; emissiveTexture?: unknown }[];
  images?: { bufferView?: number }[];
  bufferViews?: { byteOffset?: number; byteLength: number }[];
}

/** The JSON chunk of a .glb file and its binary chunk (the buffer the bufferViews point into). */
function readGlb(file: string): { json: GlbJson; bin: Buffer } {
  const buf = readFileSync(file);
  const jsonLength = buf.readUInt32LE(12); // first chunk (JSON) length, right after the 12 byte header
  const json = JSON.parse(buf.toString('utf8', 20, 20 + jsonLength)) as GlbJson;
  const binStart = 20 + jsonLength + 8; // the BIN chunk's own 8 byte header follows the JSON chunk
  return { json, bin: buf.subarray(binStart, binStart + buf.readUInt32LE(20 + jsonLength)) };
}

function glbClipNames(file: string): string[] {
  return (readGlb(file).json.animations ?? []).map((a) => a.name);
}


describe('models', () => {
  it('every species is either in MODELS or in PENDING_MODELS, never both', () => {
    for (const s of ALL_SPECIES) expect(Number(s.model in MODELS) + Number(PENDING_MODELS.has(s.model)), s.id).toBe(1);
  });

  it('hasModel and SPECIES_WITH_MODEL (src/data/models.ts) agree with MODELS', () => {
    for (const s of ALL_SPECIES) expect(hasModel(s.id), s.id).toBe(s.model in MODELS);
    expect(SPECIES_WITH_MODEL.map((s) => s.model).sort()).toEqual(Object.keys(MODELS).sort());
  });

  it('every species has a model', () => {
    expect(PENDING_MODELS.size).toBe(0);
    expect(SPECIES_WITH_MODEL).toHaveLength(ALL_SPECIES.length);
    for (const id of ['tortoise', 'meerkat', 'bison', 'reindeer', 'hyena', 'leopard', 'rhino']) expect(hasModel(id), id).toBe(true);
  });

  it('every model file exists under public/models', () => {
    for (const [key, m] of Object.entries(MODELS)) expect(existsSync(join(PUBLIC_DIR, m.url)), key).toBe(true);
  });

  it('every clip named in MODELS exists in the glb animations', () => {
    for (const [key, m] of Object.entries(MODELS)) {
      const names = glbClipNames(join(PUBLIC_DIR, m.url));
      for (const clip of Object.values(m.clips)) expect(names, `${key}: ${clip}`).toContain(clip);
    }
  });

  it('each model uses its clip set, and only the lion overrides the set clips', () => {
    expect(MODELS.zebra!.clipSet).toBe('horse');
    expect(MODELS.tiger!.clips).toEqual(CLIP_SETS.cat);
    expect(MODELS.goat!.clipSet).toBe('dog');
    for (const [key, m] of Object.entries(MODELS).filter(([k]) => k !== 'lion')) expect(m.clips, key).toEqual(CLIP_SETS[m.clipSet]);
  });

  it('each model has its temperament, default unless assigned', () => {
    expect(MODELS.bison!.temper).toBe('calm');
    expect(MODELS.tiger!.temper).toBe('prowl');
    expect(MODELS.goat!.temper).toBe('default');
  });

  it('the walk clips that last longer than the dog walk play faster', () => {
    expect(WALK_CLIP_RATE.dog).toBe(1);
    for (const [set, rate] of Object.entries(WALK_CLIP_RATE).filter(([k]) => k !== 'dog' && k !== 'bird')) expect(rate, set).toBeGreaterThan(1);
  });

  it('every species and colour variant has a portrait under public/portraits, every species a silhouette and a golden statue', () => {
    for (const { id } of [...ALL_SPECIES, ...ALL_GENES]) expect(existsSync(join(PUBLIC_DIR, 'portraits', `${id}.webp`)), id).toBe(true);
    for (const { id } of ALL_SPECIES) {
      for (const dir of ['silhouettes', 'trophies']) expect(existsSync(join(PUBLIC_DIR, dir, `${id}.webp`)), `${dir}/${id}`).toBe(true);
    }
  });

  it('every model material is non-metallic', () => {
    // glTF defaults a missing metallicFactor to 1, which leaves a model without diffuse light (near black).
    for (const [key, m] of Object.entries(MODELS)) {
      const { json } = readGlb(join(PUBLIC_DIR, m.url));
      for (const mat of json.materials ?? []) expect(mat.pbrMetallicRoughness?.metallicFactor, key).toBe(0);
    }
  });

  it('every model has a single base-color texture of at most MODEL_TEXTURE_PX', async () => {
    for (const [key, m] of Object.entries(MODELS)) {
      const { json, bin } = readGlb(join(PUBLIC_DIR, m.url));
      expect(json.textures?.length, key).toBe(1);
      expect(json.images?.length, key).toBe(1);
      for (const mat of json.materials ?? []) {
        expect(mat.pbrMetallicRoughness?.baseColorTexture, key).toBeDefined();
        expect([mat.pbrMetallicRoughness?.metallicRoughnessTexture, mat.normalTexture, mat.occlusionTexture, mat.emissiveTexture], key).toEqual([
          undefined,
          undefined,
          undefined,
          undefined,
        ]);
      }
      const view = json.bufferViews?.[json.images?.[0]?.bufferView ?? -1];
      if (!view) throw new Error(`${key}: the image is not embedded in the glb`);
      const offset = view.byteOffset ?? 0;
      const { width, height } = await sharp(bin.subarray(offset, offset + view.byteLength)).metadata();
      expect(Math.max(width, height), key).toBeLessThanOrEqual(MODEL_TEXTURE_PX);
    }
  });
});

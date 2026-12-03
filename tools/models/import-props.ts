// Imports the props (Kenney Nature Kit 2.1 and Fantasy Town Kit 2.0, CC0) into the game (docs/art/environment-assets.md
// lists them).
//   pnpm import-props   every prop kind in PROPS (src/render/props.ts), the one list of prop files
//
// A new prop gets its PROPS row first (with placeholder numbers), then this script; props.test.ts fails until the
// row carries the numbers the script prints. A Fantasy Town prop is named in TOWN_PROPS, a prop put together from
// several files in COMPOSITES; every other kind is the Nature Kit file of the same name (or a PROP_VARIANTS copy).
//
// For each prop kind:
//   - its parts (partsOf) are read from the packs, each placed at its offset and turned around y, and merged into
//     public/props/<kind>.glb. The Fantasy Town colour map is baked into vertex colours (bakeColormap), the Nature
//     Kit's teal foliage and rock-top colours become the game's greens (FOLIAGE_COLORS), a variant's colours are
//     applied over them, the materials are matte, opaque and lit (see `io` below for KHR_materials_unlit), and the
//     file is pruned and deduplicated.
//   - prints rawRadius and rawHeight (measureProp, src/render/propGeometry.ts), the numbers its PROPS row needs.
// A .glb in public/props that no PROPS kind names is deleted, so the folder always matches PROPS.
//
// Only .glb files and the colour map .png they reference are read from the packs; nothing else in them is opened.
import { Document, NodeIO, Scene, type Primitive } from '@gltf-transform/core';
import { dedup, mergeDocuments, prune, unpartition } from '@gltf-transform/functions';
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { Color } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PALETTE } from '../../src/render/palette';
import { measureProp } from '../../src/render/propGeometry';
import { PROPS } from '../../src/render/props';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const PACK_DIRS = {
  nature: join(ROOT, 'model-trial/assets/nature-kit/Models/GLTF format'),
  town: join(ROOT, 'model-trial/assets/fantasy-town-kit/Models/GLB format'),
} as const;
type Pack = keyof typeof PACK_DIRS;
const PROPS_DIR = join(ROOT, 'public/props');

/**
 * Nature Kit material name -> game colour. The kit's foliage (`leafsGreen`, `leafsDark`) and its grass, which also
 * tops the rocks (`grass`), are teal; every other material keeps its colour. The Fantasy Town materials (`colormap`,
 * `Water`) have other names, so this leaves them alone.
 */
const FOLIAGE_COLORS: Readonly<Record<string, string>> = {
  grass: PALETTE.bush,
  leafsGreen: PALETTE.leaf,
  leafsDark: PALETTE.leafDark,
};

/** Warm sandstone for the desert rocks: the kit's blue-grey `stone` and its white `_defaultMat` faces. */
const SANDSTONE_COLORS: Readonly<Record<string, string>> = {
  stone: PALETTE.sandstone,
  _defaultMat: PALETTE.sandstoneLight,
};

/** Prop kinds that are a recoloured copy of a Nature Kit file: kind -> source file name and material colours. */
const PROP_VARIANTS: Readonly<Record<string, { source: string; colors: Readonly<Record<string, string>> }>> = {
  stone_tallF_sand: { source: 'stone_tallF', colors: SANDSTONE_COLORS },
  stone_tallG_sand: { source: 'stone_tallG', colors: SANDSTONE_COLORS },
};

/** Prop kinds that are the Fantasy Town file of the same name. */
const TOWN_PROPS: ReadonlySet<string> = new Set(['cart-high', 'fountain-round', 'lantern', 'stall-bench', 'stall-green', 'stall-red']);

/** One file of a prop: turned `rotY` radians around y, then moved to `at` (glTF units, y up), before merging. */
interface Part {
  pack: Pack;
  file: string;
  at?: [number, number, number];
  rotY?: number;
  colors?: Readonly<Record<string, string>>;
}

const QUARTER = Math.PI / 2;

/**
 * A Fantasy Town wall stands on the +x edge of its 1 x 1 cell (x from 0.4 to 0.5): turned by -QUARTER it stands on the
 * +z edge, by QUARTER on the -z edge, by PI on the -x edge.
 */
function wall(file: string, cellX: number, rotY: number): Part {
  return { pack: 'town', file, at: [cellX, 0, 0], rotY };
}

/** Prop kinds put together from several files, in glTF units with y = 0 on the ground. */
const COMPOSITES: Readonly<Record<string, readonly Part[]>> = {
  // The drink stand: the open stall with a lantern at one corner.
  'drink-stand': [
    { pack: 'town', file: 'stall' },
    { pack: 'town', file: 'lantern', at: [0.4, 0, 0.38] },
  ],
  // The main building: two cells along x (MAIN_BUILDING_TILES, src/render/tiles.ts), the door on the +z side, which
  // the camera sees (CAMERA_AZIMUTH, src/render/view.ts), windows on the other walls, and on each cell a gable roof
  // (closed at both ends, ridge along x) resting on the 1 unit high walls.
  'main-building': [
    wall('wall-wood-door', -0.5, -QUARTER),
    wall('wall-wood-window-shutters', -0.5, Math.PI),
    wall('wall-wood-window-shutters', -0.5, QUARTER),
    wall('wall-wood-window-shutters', 0.5, -QUARTER),
    wall('wall-wood-window-shutters', 0.5, 0),
    wall('wall-wood-window-shutters', 0.5, QUARTER),
    { pack: 'town', file: 'roof-gable', at: [-0.5, 1, 0] },
    { pack: 'town', file: 'roof-gable', at: [0.5, 1, 0] },
  ],
  // The entrance gate: the hedge gate (on the +x cell edge, x from 0.1 to 0.5) turned to run along x and moved so its
  // middle is on the origin: it stands across the entrance approach, which runs along z.
  'entrance-gate': [{ pack: 'town', file: 'hedge-large-gate', at: [0, 0, -0.3], rotY: -QUARTER }],
  // The flower bed: red and yellow flowers in a tight cluster.
  'flower-bed': [
    { pack: 'nature', file: 'flower_redA' },
    { pack: 'nature', file: 'flower_yellowB', at: [0.2, 0, 0.12], rotY: 1.1 },
    { pack: 'nature', file: 'flower_yellowB', at: [-0.2, 0, 0.1], rotY: 2.3 },
    { pack: 'nature', file: 'flower_yellowB', at: [0.02, 0, -0.21], rotY: 0.4 },
    { pack: 'nature', file: 'flower_redA', at: [0.17, 0, -0.16], rotY: 2.8 },
    { pack: 'nature', file: 'flower_redA', at: [-0.15, 0, -0.14], rotY: 4.1 },
    { pack: 'nature', file: 'flower_redA', at: [-0.02, 0, 0.22], rotY: 5.2 },
  ],
};

function partsOf(kind: string): readonly Part[] {
  const composite = COMPOSITES[kind];
  if (composite) return composite;
  const variant = PROP_VARIANTS[kind];
  if (variant) return [{ pack: 'nature', file: variant.source, colors: variant.colors }];
  return [{ pack: TOWN_PROPS.has(kind) ? 'town' : 'nature', file: kind }];
}

/** sRGB 0..255 -> linear 0..1, the colour space of glTF vertex colours. */
function srgbToLinear(v: number): number {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

interface Pixels {
  data: Uint8Array;
  width: number;
  height: number;
}
/** Decoded colour maps by their PNG bytes as text, so the colour map every Fantasy Town file shares decodes once. */
const decoded = new Map<string, Promise<Pixels>>();
function decode(png: Uint8Array): Promise<Pixels> {
  const key = Buffer.from(png).toString('base64');
  let p = decoded.get(key);
  if (!p) {
    p = sharp(png)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
      .then(({ data, info }) => ({ data, width: info.width, height: info.height }));
    decoded.set(key, p);
  }
  return p;
}

/**
 * Replaces the colour map of every textured primitive by vertex colours: the texel under each vertex's UV (nearest;
 * glTF UV (0, 0) is the image's top-left corner; a UV outside [0, 1] throws), in linear colour. The Fantasy Town colour map is made of
 * flat swatches and vertical gradients, and every triangle's UVs stay inside one swatch, so interpolating the three
 * corner texels reproduces the texture: on every Fantasy Town file used here at most 1/255 off, measured at 15 points
 * per triangle when this was written. The UVs and tangents are dropped, and with them the texture (prune).
 */
async function bakeColormap(doc: Document): Promise<void> {
  const prims: Primitive[] = doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives());
  for (const prim of prims) {
    const texture = prim.getMaterial()?.getBaseColorTexture();
    if (!texture) continue;
    const png = texture.getImage();
    const uv = prim.getAttribute('TEXCOORD_0');
    if (!png || !uv) throw new Error(`textured primitive without ${png ? 'UVs' : 'image'}`);
    const { data, width, height } = await decode(png);
    const n = uv.getCount();
    const colors = new Float32Array(n * 3);
    const t = [0, 0];
    for (let i = 0; i < n; i++) {
      uv.getElement(i, t);
      const [u, v] = [t[0]!, t[1]!];
      // glTF samples REPEAT by default; clamping a UV outside [0, 1] to the edge would bake a wrong color.
      if (u < 0 || u > 1 || v < 0 || v > 1) throw new Error(`UV (${u}, ${v}) outside [0, 1]: the bake does not wrap`);
      const x = Math.min(width - 1, Math.floor(u * width));
      const y = Math.min(height - 1, Math.floor(v * height));
      const k = (y * width + x) * 4;
      colors.set([srgbToLinear(data[k]!), srgbToLinear(data[k + 1]!), srgbToLinear(data[k + 2]!)], i * 3);
    }
    const buffer = doc.getRoot().listBuffers()[0] ?? null;
    prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setArray(colors).setBuffer(buffer));
    prim.setAttribute('TEXCOORD_0', null);
    prim.setAttribute('TANGENT', null);
  }
  for (const m of doc.getRoot().listMaterials()) m.setBaseColorTexture(null);
}

function recolor(doc: Document, colors: Readonly<Record<string, string>>): void {
  for (const m of doc.getRoot().listMaterials()) {
    const hex = colors[m.getName()];
    const [r, g, b] = m.getBaseColorFactor();
    if (hex) {
      // glTF colour factors are linear; three converts the sRGB hex to its linear working colour space.
      const c = new Color(hex);
      m.setBaseColorFactor([c.r, c.g, c.b, 1]);
    } else {
      // The game draws every prop with one opaque material (mergedProp), so the fountain's half-transparent water is
      // made opaque here too, and the file shows what the game shows.
      m.setBaseColorFactor([r, g, b, 1]);
    }
    m.setAlphaMode('OPAQUE');
    // Once lit, the kit's factors (metallic 1, roughness 1) would leave the props without diffuse light, near black
    // in a scene without an environment map.
    m.setMetallicFactor(0);
    m.setRoughnessFactor(1);
  }
}

// No extension is registered, so reading drops every extension the kits use, KHR_materials_unlit among them (it logs
// "Missing optional extension"): the props are lit by the scene like everything else.
const io = new NodeIO();

async function readPart(part: Part): Promise<Document> {
  const doc = await io.read(join(PACK_DIRS[part.pack], `${part.file}.glb`));
  await bakeColormap(doc);
  recolor(doc, { ...FOLIAGE_COLORS, ...part.colors });
  return doc;
}

/**
 * The prop as one document. A single part that stays in place is its file as is; several parts are merged, each
 * part's scene under a node carrying its offset and turn.
 */
async function buildProp(kind: string): Promise<Document> {
  const parts = partsOf(kind);
  const [only] = parts;
  if (parts.length === 1 && only && !only.at && !only.rotY) {
    const doc = await readPart(only);
    await doc.transform(prune(), dedup());
    return doc;
  }
  const doc = new Document();
  doc.createBuffer();
  const scene = doc.createScene(kind);
  for (const part of parts) {
    const source = await readPart(part);
    const sourceScene = source.getRoot().listScenes()[0];
    if (!sourceScene) throw new Error(`${part.file}: no scene`);
    const copied = mergeDocuments(doc, source).get(sourceScene);
    if (!(copied instanceof Scene)) throw new Error(`${part.file}: scene not merged`);
    const rotY = part.rotY ?? 0;
    const holder = doc
      .createNode(part.file)
      .setTranslation(part.at ?? [0, 0, 0])
      .setRotation([0, Math.sin(rotY / 2), 0, Math.cos(rotY / 2)]);
    for (const child of copied.listChildren()) holder.addChild(child);
    scene.addChild(holder);
    copied.dispose();
  }
  doc.getRoot().setDefaultScene(scene);
  await doc.transform(unpartition(), prune(), dedup());
  return doc;
}

const kinds = Object.keys(PROPS).sort();
for (const kind of kinds) {
  if (PROPS[kind]?.url !== `/props/${kind}.glb`) throw new Error(`${kind}: PROPS url must be /props/${kind}.glb`);
}
mkdirSync(PROPS_DIR, { recursive: true });
for (const file of readdirSync(PROPS_DIR)) {
  if (file.endsWith('.glb') && !kinds.includes(file.slice(0, -'.glb'.length))) {
    rmSync(join(PROPS_DIR, file));
    console.log(`${file}: no longer used, deleted`);
  }
}
for (const kind of kinds) {
  const doc = await buildProp(kind);
  const out = join(PROPS_DIR, `${kind}.glb`);
  const glb = await io.writeBinary(doc);
  writeFileSync(out, glb);
  // Measured as the game loads it (props.test.ts measures the same way).
  const gltf = await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength) as ArrayBuffer, '');
  const raw = measureProp(gltf.scene);
  const n = (v: number) => v.toFixed(3);
  console.log(`${kind}: ${Math.round(statSync(out).size / 1024)} KiB, ${doc.getRoot().listMaterials().length} materials`);
  console.log(`  ${kind}: prop('/props/${kind}.glb', ${n(raw.rawRadius)}, ${n(raw.rawHeight)}, <scale>),`);
}

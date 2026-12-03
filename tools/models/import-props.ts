// Imports the props (Kenney Nature Kit 2.1, CC0) into the game (docs/art/environment-assets.md lists them).
//   pnpm import-props   every prop kind in PROPS (src/render/props.ts), the one list of prop files
//
// A new prop gets its PROPS row first (with placeholder numbers), then this script; props.test.ts fails until the
// row carries the numbers the script prints. A prop from another pack needs its source added here first.
//
// For each prop kind:
//   - model-trial/assets/nature-kit/Models/GLTF format/<source>.glb -> public/props/<kind>.glb, where the source is the
//     kind itself or, for a recoloured copy, PROP_VARIANTS names it. The teal foliage and rock-top colours become the
//     game's greens (FOLIAGE_COLORS), a variant's colours are applied over them, the materials are matte and lit (see
//     `io` below for KHR_materials_unlit), and the file is pruned and deduplicated.
//   - prints rawRadius and rawHeight (measureProp, src/render/propGeometry.ts), the numbers its PROPS row needs.
// A .glb in public/props that no PROPS kind names is deleted, so the folder always matches PROPS.
import { NodeIO, type Document } from '@gltf-transform/core';
import { dedup, prune } from '@gltf-transform/functions';
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Color } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PALETTE } from '../../src/render/palette';
import { measureProp } from '../../src/render/propGeometry';
import { PROPS } from '../../src/render/props';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SOURCE_DIR = join(ROOT, 'model-trial/assets/nature-kit/Models/GLTF format');
const PROPS_DIR = join(ROOT, 'public/props');

/**
 * Nature Kit material name -> game colour. The kit's foliage (`leafsGreen`, `leafsDark`) and its grass, which also
 * tops the rocks (`grass`), are teal; every other material keeps its colour.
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

function recolor(doc: Document, colors: Readonly<Record<string, string>>): void {
  for (const m of doc.getRoot().listMaterials()) {
    const hex = colors[m.getName()];
    if (hex) {
      // glTF colour factors are linear; three converts the sRGB hex to its linear working colour space.
      const c = new Color(hex);
      m.setBaseColorFactor([c.r, c.g, c.b, 1]);
    }
    // Once lit, the kit's factors (metallic 1, roughness 1) would leave the props without diffuse light, near black
    // in a scene without an environment map.
    m.setMetallicFactor(0);
    m.setRoughnessFactor(1);
  }
}

const kinds = Object.keys(PROPS).sort();
for (const kind of kinds) {
  if (PROPS[kind]?.url !== `/props/${kind}.glb`) throw new Error(`${kind}: PROPS url must be /props/${kind}.glb`);
}
mkdirSync(PROPS_DIR, { recursive: true });
// No extension is registered, so reading drops every extension the kit uses, KHR_materials_unlit among them (it logs
// "Missing optional extension"): the props are lit by the scene like everything else.
const io = new NodeIO();
for (const file of readdirSync(PROPS_DIR)) {
  if (file.endsWith('.glb') && !kinds.includes(file.slice(0, -'.glb'.length))) {
    rmSync(join(PROPS_DIR, file));
    console.log(`${file}: no longer used, deleted`);
  }
}
for (const kind of kinds) {
  const variant = PROP_VARIANTS[kind];
  const doc = await io.read(join(SOURCE_DIR, `${variant?.source ?? kind}.glb`));
  recolor(doc, { ...FOLIAGE_COLORS, ...variant?.colors });
  await doc.transform(prune(), dedup());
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

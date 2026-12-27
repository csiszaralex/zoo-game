import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Box3, type Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { ALL_DECORATIONS, ALL_SHOPS, BREEDING_CENTRE } from '../data';
import { CENTRE_PROP, DECOR_PROPS, ENTRANCE_GATE_PROP, SHOP_PROPS, TURNED_DECORATIONS } from './objectProps';
import { measureProp } from './propGeometry';
import { PROPS, VISITOR_PROPS } from './props';
import { SCENERY_PROPS } from './sceneryLayout';
import { MAIN_BUILDING_STAGES } from './mainBuilding';
import { extent } from './tiles';

const PUBLIC_DIR = join(process.cwd(), 'public');
/** The PROPS rows carry the numbers `pnpm import-props` prints, rounded to 3 decimals. */
const TOLERANCE = 0.001;

async function load(kind: string): Promise<Object3D> {
  const def = PROPS[kind];
  if (!def) throw new Error(`No prop ${kind}`);
  const buf = readFileSync(join(PUBLIC_DIR, def.url));
  const gltf = await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, '');
  return gltf.scene;
}

/** Half the width (x) and depth (z) of a prop at its PROPS scale, measured from its origin to its farthest side. */
async function halfSize(kind: string): Promise<[number, number]> {
  const box = new Box3().setFromObject(await load(kind));
  const scale = PROPS[kind]?.scale ?? NaN;
  return [Math.max(-box.min.x, box.max.x) * scale, Math.max(-box.min.z, box.max.z) * scale];
}

describe('PROPS', () => {
  it('every row matches the foot radius and height of its file', async () => {
    for (const [kind, def] of Object.entries(PROPS)) {
      const raw = measureProp(await load(kind));
      expect(Math.abs(raw.rawRadius - def.rawRadius), `${kind} rawRadius ${raw.rawRadius}`).toBeLessThanOrEqual(TOLERANCE);
      expect(Math.abs(raw.rawHeight - def.rawHeight), `${kind} rawHeight ${raw.rawHeight}`).toBeLessThanOrEqual(TOLERANCE);
    }
  });

  it('every file exists and is listed by name in LICENSES.md', () => {
    const licenses = readFileSync(join(PUBLIC_DIR, 'models/LICENSES.md'), 'utf8');
    for (const [kind, def] of Object.entries(PROPS)) {
      expect(existsSync(join(PUBLIC_DIR, def.url)), kind).toBe(true);
      expect(licenses.includes(`\`${def.url.slice(1)}\``), `${def.url} in LICENSES.md`).toBe(true);
    }
  });

  it('every shop, decoration, building, scenery and visitor kind has a row', () => {
    for (const s of ALL_SHOPS) expect(PROPS[SHOP_PROPS[s.id] ?? ''], s.id).toBeDefined();
    for (const d of ALL_DECORATIONS) expect(PROPS[DECOR_PROPS[d.id] ?? ''], d.id).toBeDefined();
    for (const kind of [...MAIN_BUILDING_STAGES.map((s) => s.prop), ENTRANCE_GATE_PROP, ...SCENERY_PROPS.map((p) => p.kind), ...VISITOR_PROPS]) expect(PROPS[kind], kind).toBeDefined();
  });

  it('shops and decorations stand inside their footprint, the main building inside its tiles', async () => {
    const models = [...Object.entries(SHOP_PROPS), ...Object.entries(DECOR_PROPS)];
    const sizeOf = (id: string): number => (ALL_SHOPS.find((d) => d.id === id) ?? ALL_DECORATIONS.find((d) => d.id === id))?.size ?? 1;
    for (const [id, kind] of models.filter(([id]) => TURNED_DECORATIONS.has(id))) {
      // Turned any way (objectProps), so its foot must fit the circle inside the tile; a tree's canopy may reach beyond.
      const def = PROPS[kind];
      expect(def && def.rawRadius * def.scale, `${id}: ${kind}`).toBeLessThanOrEqual(0.5);
    }
    for (const [id, kind] of models.filter(([id]) => !TURNED_DECORATIONS.has(id))) {
      const [hx, hz] = await halfSize(kind);
      expect(Math.max(hx, hz), `${id}: ${kind}`).toBeLessThanOrEqual(sizeOf(id) / 2);
    }
    const [w, d] = extent(MAIN_BUILDING_STAGES[0]!.tiles);
    const [hx, hz] = await halfSize(MAIN_BUILDING_STAGES[0]!.prop);
    expect(hx).toBeLessThanOrEqual(w / 2);
    expect(hz).toBeLessThanOrEqual(d / 2);
    const [cx, cz] = await halfSize(CENTRE_PROP);
    expect(Math.max(cx, cz), CENTRE_PROP).toBeLessThanOrEqual(BREEDING_CENTRE.size / 2);
  });
});

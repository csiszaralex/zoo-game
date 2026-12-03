import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { measureProp } from './propGeometry';
import { PROPS } from './props';

const PUBLIC_DIR = join(process.cwd(), 'public');
/** The PROPS rows carry the numbers `pnpm import-props` prints, rounded to 3 decimals. */
const TOLERANCE = 0.001;

describe('PROPS', () => {
  it('every row matches the foot radius and height of its file', async () => {
    for (const [kind, def] of Object.entries(PROPS)) {
      const buf = readFileSync(join(PUBLIC_DIR, def.url));
      const gltf = await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, '');
      const raw = measureProp(gltf.scene);
      expect(Math.abs(raw.rawRadius - def.rawRadius), `${kind} rawRadius ${raw.rawRadius}`).toBeLessThanOrEqual(TOLERANCE);
      expect(Math.abs(raw.rawHeight - def.rawHeight), `${kind} rawHeight ${raw.rawHeight}`).toBeLessThanOrEqual(TOLERANCE);
    }
  });
});

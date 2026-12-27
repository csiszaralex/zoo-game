// Imports a colour variant texture made by `pnpm meshy retexture <id>` into the game.
//   pnpm import-texture <base> <id>   model-trial/<base>/<id>.png -> public/textures/<id>.webp
// It is scaled down to MODEL_TEXTURE_PX and saved as WebP, like the base colour textures inside the animal models
// (tools/models/import.ts), so the variant looks as sharp as the species' own texture and costs as little memory.
import { mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { MODEL_TEXTURE_PX } from '../../src/render/models';
import { TEXTURE_QUALITY } from './glbFile';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const [base, id] = process.argv.slice(2);
if (!base || !id) {
  console.log('Usage: pnpm import-texture <base animal id> <texture id>');
  process.exit(1);
}
const source = join(ROOT, 'model-trial', base, `${id}.png`);
const outDir = join(ROOT, 'public/textures');
mkdirSync(outDir, { recursive: true });
const out = join(outDir, `${id}.webp`);
await sharp(source).resize(MODEL_TEXTURE_PX, MODEL_TEXTURE_PX, { fit: 'inside' }).webp({ quality: TEXTURE_QUALITY }).toFile(out);
console.log(`${out} ${Math.round(statSync(out).size / 1024)} KiB`);

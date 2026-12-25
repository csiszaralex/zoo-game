// Draws the pictures of the animal book from the game's own models, in the installed Chrome:
//   pnpm import-portraits
//   - public/portraits/<gene id>.webp: a species in each of its colour variants, on white like the species portraits
//   - public/silhouettes/<species id>.webp: the species as a flat shape on a transparent background
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { createServer } from 'vite';
import { ALL_GENES, ALL_SPECIES, getSpecies } from '../../src/data';
import { MODELS } from '../../src/render/models';
import { VARIANT_TEXTURES } from '../../src/render/variants';
import { PORTRAIT_PX } from '../../src/ui/icons';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const PORTRAITS = join(ROOT, 'public/portraits');
const SILHOUETTES = join(ROOT, 'public/silhouettes');
const SILHOUETTE_COLOR = '#b9c8b4';
const PORT = 5199;
/** Empty border around the animal, in pixels of the finished picture. */
const MARGIN = 10;

mkdirSync(SILHOUETTES, { recursive: true });
const server = await createServer({ root: ROOT, server: { port: PORT, strictPort: true }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto(`http://localhost:${PORT}/tools/models/portrait-scene.html`);
  await page.waitForFunction(() => 'drawAnimal' in window);

  const draw = async (speciesId: string, texture: string | null): Promise<Buffer> => {
    const model = MODELS[getSpecies(speciesId).model];
    if (!model) throw new Error(`No model for ${speciesId}`);
    const url = await page.evaluate(([u, tex]) => window.drawAnimal(u, tex), [model.url, texture] as const);
    return sharp(Buffer.from(url.split(',')[1]!, 'base64')).trim().toBuffer();
  };
  /** The drawing in the middle of a transparent PORTRAIT_PX square, as PNG. */
  const fitted = (image: Buffer) => {
    const inner = PORTRAIT_PX - 2 * MARGIN;
    const background = { r: 0, g: 0, b: 0, alpha: 0 };
    return sharp(image)
      .resize(inner, inner, { fit: 'contain', background })
      .extend({ top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN, background })
      .png()
      .toBuffer();
  };

  for (const { id, speciesId } of ALL_GENES) {
    const texture = VARIANT_TEXTURES[id];
    if (!texture) throw new Error(`No texture for ${id}`);
    const image = await fitted(await draw(speciesId, texture));
    await sharp(image).flatten({ background: '#ffffff' }).webp().toFile(join(PORTRAITS, `${id}.webp`));
  }
  for (const { id } of ALL_SPECIES) {
    const shape = await fitted(await draw(id, null));
    const flat = sharp({ create: { width: PORTRAIT_PX, height: PORTRAIT_PX, channels: 4, background: SILHOUETTE_COLOR } });
    await flat.composite([{ input: shape, blend: 'dest-in' }]).webp({ quality: 60 }).toFile(join(SILHOUETTES, `${id}.webp`));
  }
  console.log(`${ALL_GENES.length} variant portraits, ${ALL_SPECIES.length} silhouettes`);
} finally {
  await browser.close();
  await server.close();
}

// Draws the pictures of the animal book and the decorations from the game's own models, in the installed Chrome:
//   pnpm import-portraits           all of them
//   pnpm import-portraits decor     the decorations only
//   - public/portraits/<gene id>.webp: a species in each of its colour variants, on white like the species portraits
//   - public/silhouettes/<species id>.webp: the species as a flat shape on a transparent background
//   - public/trophies/<species id>.webp: the species' golden statue, on white
//   - public/decor/<decoration id>.webp: the decoration as it looks on the map, on a transparent background
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { createServer } from 'vite';
import { ALL_DECORATIONS, ALL_GENES, ALL_SPECIES, getSpecies } from '../../src/data';
import { MODELS } from '../../src/render/models';
import { DECOR_PROPS } from '../../src/render/objectProps';
import { propDef } from '../../src/render/props';
import { VARIANT_TEXTURES } from '../../src/render/variants';
import { PORTRAIT_PX } from '../../src/ui/icons';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const PORTRAITS = join(ROOT, 'public/portraits');
const SILHOUETTES = join(ROOT, 'public/silhouettes');
const TROPHIES = join(ROOT, 'public/trophies');
const DECOR = join(ROOT, 'public/decor');
const SILHOUETTE_COLOR = '#b9c8b4';
const PORT = 5199;
const decorOnly = process.argv[2] === 'decor';
/** Empty border around the drawing, in pixels of the finished picture. */
const MARGIN = 10;

for (const dir of [SILHOUETTES, TROPHIES, DECOR]) mkdirSync(dir, { recursive: true });
const server = await createServer({ root: ROOT, server: { port: PORT, strictPort: true }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto(`http://localhost:${PORT}/tools/models/portrait-scene.html`);
  await page.waitForFunction(() => 'drawProp' in window);

  const modelUrl = (speciesId: string): string => {
    const model = MODELS[getSpecies(speciesId).model];
    if (!model) throw new Error(`No model for ${speciesId}`);
    return model.url;
  };
  const trimmed = (dataUrl: string) => sharp(Buffer.from(dataUrl.split(',')[1]!, 'base64')).trim().toBuffer();
  const draw = async (speciesId: string, texture: string | null) =>
    trimmed(await page.evaluate(([u, tex]) => window.drawAnimal(u, tex), [modelUrl(speciesId), texture] as const));
  const drawTrophy = async (speciesId: string) => trimmed(await page.evaluate((u) => window.drawTrophy(u), modelUrl(speciesId)));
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

  for (const { id } of ALL_DECORATIONS) {
    const { url } = propDef(DECOR_PROPS[id] ?? '');
    await sharp(await fitted(await trimmed(await page.evaluate((u) => window.drawProp(u), url)))).webp().toFile(join(DECOR, `${id}.webp`));
  }
  console.log(`${ALL_DECORATIONS.length} decorations`);

  for (const { id, speciesId } of decorOnly ? [] : ALL_GENES) {
    const texture = VARIANT_TEXTURES[id];
    if (!texture) throw new Error(`No texture for ${id}`);
    const image = await fitted(await draw(speciesId, texture));
    await sharp(image).flatten({ background: '#ffffff' }).webp().toFile(join(PORTRAITS, `${id}.webp`));
  }
  for (const { id } of decorOnly ? [] : ALL_SPECIES) {
    const shape = await fitted(await draw(id, null));
    const flat = sharp({ create: { width: PORTRAIT_PX, height: PORTRAIT_PX, channels: 4, background: SILHOUETTE_COLOR } });
    await flat.composite([{ input: shape, blend: 'dest-in' }]).webp({ quality: 60 }).toFile(join(SILHOUETTES, `${id}.webp`));
    await sharp(await fitted(await drawTrophy(id))).flatten({ background: '#ffffff' }).webp().toFile(join(TROPHIES, `${id}.webp`));
  }
  if (!decorOnly) console.log(`${ALL_GENES.length} variant portraits, ${ALL_SPECIES.length} silhouettes and golden statues`);
} finally {
  await browser.close();
  await server.close();
}

// Makes the pictures of the game's name from their sources in the gitignored model-trial/brand:
//   pnpm import-brand
//   - logo.jpeg (made by Alex with Gemini) -> public/brand/logo.webp, cut out of its plain background
//   - public/brand/icon.svg (drawn by hand) -> public/brand/icon-180.png, for the home screens that take no SVG
//   - park.png (a photo of a park) and the logo -> public/brand/share.jpg, shown where the game's link is shared
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SOURCE = `${ROOT}model-trial/brand/`;
const OUT = `${ROOT}public/brand/`;
const LOGO_HEIGHT = 800;
const SHARE = { width: 1200, height: 630 };
/** How far a colour may be from the background's (0..255 per channel, the largest difference) and still be background. */
const BACKGROUND_TOLERANCE = 14;
/** A plain patch of fewer pixels than this belongs to the drawing: the glints in the eyes. */
const SMALLEST_GAP = 150;
/** How many pixels of the edge go with the background, so no pale rim is left. */
const RIM = 2;

/** The drawing without its background, also in the gaps it closes around. */
async function cutOut(file: string): Promise<Buffer> {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const count = width * height;
  const plain = (i: number) => [0, 1, 2].every((c) => Math.abs(data[i * 4 + c]! - data[c]!) <= BACKGROUND_TOLERANCE);
  const seen = new Uint8Array(count);
  const background = new Uint8Array(count);
  const neighbours = (i: number) => [i % width > 0 ? i - 1 : -1, i % width < width - 1 ? i + 1 : -1, i - width, i + width].filter((n) => n >= 0 && n < count);
  for (let start = 0; start < count; start++) {
    if (seen[start] || !plain(start)) continue;
    const patch = [start];
    seen[start] = 1;
    for (let at = 0; at < patch.length; at++) {
      for (const n of neighbours(patch[at]!)) {
        if (seen[n] || !plain(n)) continue;
        seen[n] = 1;
        patch.push(n);
      }
    }
    if (patch.length >= SMALLEST_GAP) for (const i of patch) background[i] = 1;
  }
  for (let step = 0; step < RIM; step++) {
    const edge: number[] = [];
    for (let i = 0; i < count; i++) if (!background[i] && neighbours(i).some((n) => background[n])) edge.push(i);
    for (const i of edge) background[i] = 1;
  }
  for (let i = 0; i < count; i++) if (background[i]) data[i * 4 + 3] = 0;
  return sharp(data, { raw: { width, height, channels: 4 } }).png().toBuffer();
}

const logo = await sharp(await cutOut(`${SOURCE}logo.jpeg`)).trim().toBuffer();
await sharp(logo).resize({ height: LOGO_HEIGHT }).webp({ quality: 80 }).toFile(`${OUT}logo.webp`);
await sharp(`${OUT}icon.svg`, { density: 300 }).resize(180, 180).png().toFile(`${OUT}icon-180.png`);
const onShare = await sharp(logo).resize({ height: SHARE.height - 50 }).png().toBuffer({ resolveWithObject: true });
await sharp(`${SOURCE}park.png`)
  .resize({ ...SHARE, fit: 'cover' })
  .composite([{ input: onShare.data, left: 40, top: 25 }])
  .jpeg({ quality: 82 })
  .toFile(`${OUT}share.jpg`);
for (const file of ['logo.webp', 'icon-180.png', 'share.jpg']) {
  const { width, height } = await sharp(OUT + file).metadata();
  console.log(`${file}: ${width} x ${height}, ${Math.round(statSync(OUT + file).size / 1024)} KiB`);
}

// Makes the pictures of the game's name from their sources in the gitignored model-trial/brand:
//   pnpm import-brand
//   - logo.jpeg (made by Alex with Gemini) -> public/brand/logo.webp, cut out of its plain background
//   - public/brand/icon.svg (drawn by hand) -> public/brand/icon-180.png, for the home screens that take no SVG, and the icons of the
//     installed app (src/offline/build.ts); the maskable one is smaller on a full background, as the system cuts its own shape out of it
//   - park.png (a photo of a park) and the logo -> public/brand/share.jpg, shown where the game's link is shared
import { readFileSync, statSync } from 'node:fs';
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
for (const size of [180, 192, 512]) await sharp(`${OUT}icon.svg`, { density: 600 }).resize(size, size).png().toFile(`${OUT}icon-${size}.png`);
const drawing = readFileSync(`${OUT}icon.svg`, 'utf8').replace(/<\/?svg[^>]*>|<rect[^>]*>/g, '').trim();
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#2c8642"/><g transform="translate(32 32) scale(0.72) translate(-32 -32)">${drawing}</g></svg>`;
await sharp(Buffer.from(maskable), { density: 600 }).resize(512, 512).png().toFile(`${OUT}icon-maskable-512.png`);
const onShare = await sharp(logo).resize({ height: SHARE.height - 50 }).png().toBuffer({ resolveWithObject: true });
await sharp(`${SOURCE}park.png`)
  .resize({ ...SHARE, fit: 'cover' })
  .composite([{ input: onShare.data, left: 40, top: 25 }])
  .jpeg({ quality: 82 })
  .toFile(`${OUT}share.jpg`);
for (const file of ['logo.webp', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'share.jpg']) {
  const { width, height } = await sharp(OUT + file).metadata();
  console.log(`${file}: ${width} x ${height}, ${Math.round(statSync(OUT + file).size / 1024)} KiB`);
}

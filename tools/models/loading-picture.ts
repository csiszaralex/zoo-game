// Draws the pictures of the loading screen (index.html) from the game's own models, in the installed Chrome:
//   pnpm import-loading-picture
//   - public/loading/<species id>.webp: STEPS moments of the species' walk side by side, each as wide as the others
//   - public/loading/trees.webp: the plants passing by behind them, repeating without a seam
// It prints the sizes index.html needs.
import { mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { MODELS } from '../../src/render/models';
import { propDef } from '../../src/render/props';
import { pictureOf, withPortraitPage } from './portrait-page';

const OUT = join(fileURLToPath(new URL('../../', import.meta.url)), 'public/loading');
const STEPS = 10;
/** The walkers and how high each picture is, in pixels: twice what the screen shows, for sharp displays. */
const WALKERS: Readonly<Record<string, number>> = { giraffe: 280, asian_elephant: 210, zebra: 160, lion: 150, flamingo: 120 };
/** The plants of a stretch of TREES_WIDTH pixels: where each one's middle is, and its height. */
const TREES_WIDTH = 2000;
const TREES_HEIGHT = 330;
const TREES: readonly (readonly [string, number, number])[] = [
  ['tree_default', 170, 320], ['plant_bushDetailed', 330, 80], ['tree_pineRoundA', 560, 260], ['tree_oak', 860, 290],
  ['plant_bushLarge', 1010, 80], ['tree_default', 1260, 250], ['tree_pineRoundA', 1430, 300], ['plant_bushDetailed', 1610, 90], ['tree_oak', 1800, 250],
];
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };

mkdirSync(OUT, { recursive: true });
const report = (file: string, note: string) => console.log(`${file}: ${Math.round(statSync(join(OUT, file)).size / 1024)} KiB, ${note}`);

await withPortraitPage(async (page) => {
  for (const [id, height] of Object.entries(WALKERS)) {
    const { url, clips } = MODELS[id]!;
    const drawn = (await page.evaluate(([u, clip, n]) => window.drawSteps(u, clip, n), [url, clips.walk, STEPS] as const)).map(pictureOf);
    // One frame for every step: the smallest that holds them all, so the animal does not jump about.
    const { info: whole } = await sharp({ create: { width: 1024, height: 1024, channels: 4, background: CLEAR } })
      .composite(drawn.map((input) => ({ input })))
      .png()
      .toBuffer()
      .then((all) => sharp(all).trim().toBuffer({ resolveWithObject: true }));
    const area = { left: -whole.trimOffsetLeft!, top: -whole.trimOffsetTop!, width: whole.width, height: whole.height };
    const width = Math.round((area.width / area.height) * height / 2) * 2;
    const steps = await Promise.all(drawn.map((d) => sharp(d).extract(area).resize(width, height, { fit: 'fill' }).png().toBuffer()));
    await sharp({ create: { width: width * STEPS, height, channels: 4, background: CLEAR } })
      .composite(steps.map((input, i) => ({ input, left: i * width, top: 0 })))
      .webp({ quality: 55, alphaQuality: 60 })
      .toFile(join(OUT, `${id}.webp`));
    report(`${id}.webp`, `a step is ${width} x ${height}`);
  }
  const plants = await Promise.all(
    TREES.map(async ([kind, x, height]) => {
      const picture = await page.evaluate((u) => window.drawProp(u, true), propDef(kind).url);
      const { data, info } = await sharp(await sharp(pictureOf(picture)).trim().toBuffer()).resize({ height }).png().toBuffer({ resolveWithObject: true });
      return { input: data, left: Math.round(x - info.width / 2), top: TREES_HEIGHT - height };
    }),
  );
  await sharp({ create: { width: TREES_WIDTH, height: TREES_HEIGHT, channels: 4, background: CLEAR } })
    .composite(plants)
    .webp({ quality: 55, alphaQuality: 60 })
    .toFile(join(OUT, 'trees.webp'));
  report('trees.webp', `${TREES_WIDTH} x ${TREES_HEIGHT}`);
});

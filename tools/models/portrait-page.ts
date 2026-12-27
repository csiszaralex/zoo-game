// Opens tools/models/portrait-scene.html in the installed Chrome, for the tools that draw pictures from the game's models.
import { fileURLToPath } from 'node:url';
import { chromium, type Page } from '@playwright/test';
import { createServer } from 'vite';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const PORT = 5199;

/** Runs `work` with the page, whose window has the drawing functions of portrait-scene.ts, and closes everything after it. */
export async function withPortraitPage(work: (page: Page) => Promise<void>): Promise<void> {
  const server = await createServer({ root: ROOT, server: { port: PORT, strictPort: true }, logLevel: 'error' });
  await server.listen();
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error(e.message));
    await page.goto(`http://localhost:${PORT}/tools/models/portrait-scene.html`);
    await page.waitForFunction(() => 'drawSteps' in window);
    await work(page);
  } finally {
    await browser.close();
    await server.close();
  }
}

/** The picture in a data URL a drawing function gives. */
export const pictureOf = (dataUrl: string): Buffer => Buffer.from(dataUrl.split(',')[1]!, 'base64');

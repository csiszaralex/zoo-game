import { expect, test as base, type Page } from '@playwright/test';
import type { GameState } from '../src/game';
import { t } from '../src/i18n/t';
import { SAVE_KEY } from '../src/save/storage';

/** The middle of the map area at the viewport of playwright.config.ts; bare ground in a new game. */
export const MAP_MIDDLE = { x: 640, y: 360 };

/** The path tile in front of the entrance, and one beside a habitat placed at MAP_MIDDLE, in the same column of tiles. */
export const GATE = { x: 460, y: 460 };
export const BESIDE_HABITAT = { x: 580, y: 391 };

/** The main building, beside the entrance. */
export const MAIN_BUILDING = { x: 470, y: 530 };

/** On the 'brook' area left of the plot, between the brook's two bays. */
export const ON_THE_BROOK = { x: 420, y: 155 };
/** In the brook's lower bay (AreaDef.landscape), where nothing can be built. */
export const IN_THE_BAY = { x: 285, y: 210 };

/** A page that fails its test when the game throws or a file of it is missing. */
export const test = base.extend({
  page: async ({ page }, runTest) => {
    const problems: string[] = [];
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('response', (r) => {
      // The browser asks for the tab icon by itself; the game has none.
      if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) problems.push(`${r.status()} ${r.url()}`);
    });
    await runTest(page);
    expect(problems).toEqual([]);
  },
});

export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** Opens the game and waits until the loading screen has gone. */
export async function openGame(page: Page): Promise<void> {
  await page.goto('/');
  await gameLoaded(page);
}

export async function gameLoaded(page: Page): Promise<void> {
  await expect(button(page, t('settings.title'))).toBeVisible();
  await expect(page.getByText(t('boot.loading'))).toHaveCount(0);
}

/** The stored save as text, or null (idb-keyval's default database). */
export function storedText(page: Page): Promise<string | null> {
  return page.evaluate(
    (key) =>
      new Promise<string | null>((resolve, reject) => {
        const open = indexedDB.open('keyval-store');
        open.onupgradeneeded = () => open.result.createObjectStore('keyval');
        open.onerror = () => reject(new Error('the database does not open'));
        open.onsuccess = () => {
          const read = open.result.transaction('keyval').objectStore('keyval').get(key);
          read.onerror = () => reject(new Error('the save cannot be read'));
          read.onsuccess = () => {
            open.result.close();
            resolve((read.result as string | undefined) ?? null);
          };
        };
      }),
    SAVE_KEY,
  );
}

export async function storedGame(page: Page): Promise<GameState | null> {
  const text = await storedText(page);
  return text === null ? null : (JSON.parse(text) as GameState);
}

/** Stores `text` as the save before the game first runs, from an empty page of the same address. */
export async function storeBeforeStart(page: Page, text: string): Promise<void> {
  await page.route('**/empty-page', (route) => route.fulfill({ contentType: 'text/html', body: '<p>empty</p>' }));
  await page.goto('/empty-page');
  await page.evaluate(
    ([key, value]) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('keyval-store');
        open.onupgradeneeded = () => open.result.createObjectStore('keyval');
        open.onerror = () => reject(new Error('the database does not open'));
        open.onsuccess = () => {
          const tx = open.result.transaction('keyval', 'readwrite');
          tx.objectStore('keyval').put(value, key);
          tx.onerror = () => reject(new Error('the save cannot be written'));
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
    [SAVE_KEY, text] as const,
  );
}

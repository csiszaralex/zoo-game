import { readFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import type { FirstStep } from '../src/data';
import type { GameState } from '../src/game';
import { defName, t } from '../src/i18n/t';
import { BESIDE_HABITAT, GATE, MAP_MIDDLE, button, gameLoaded, openGame, storeBeforeStart, storedGame, storedText, test } from './zoo';

test('a new player builds a habitat and buys a pair, and finds them again after a reload', async ({ page }) => {
  await openGame(page);
  await page.getByRole('button', { name: t('hud.buildMode') }).click();
  await page.getByRole('button', { name: defName('habitat', 'savanna') }).first().click();
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  // Placing a habitat returns to the build menu; Escape leaves build mode, so the next click opens the habitat.
  await expect(button(page, t('build.cat.habitat'))).toBeVisible();
  await page.keyboard.press('Escape');
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  await expect(page.getByText(t('habitatPanel.empty'))).toBeVisible();
  await button(page, t('sex.m')).first().click();
  await button(page, t('sex.f')).first().click();
  const animals = async () => (await storedGame(page))?.objects.flatMap((o) => (o.kind === 'habitat' ? o.animals.map((a) => `${a.speciesId} ${a.sex}`) : []));
  await expect.poll(animals).toEqual(['zebra m', 'zebra f']);

  await page.reload();
  await gameLoaded(page);
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  await expect(page.getByText(t('habitatPanel.animals', { count: 2, max: 6 }))).toBeVisible();
});

test('the first steps lead a new player from the habitat to the first care, and can be skipped', async ({ page }) => {
  await openGame(page);
  const step = (id: FirstStep) => expect(page.getByRole('heading', { name: t(`firstStep.${id}`) })).toBeVisible();
  await step('habitat');
  await page.getByRole('button', { name: t('hud.buildMode') }).click();
  await page.getByRole('button', { name: defName('habitat', 'savanna') }).first().click();
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);

  await step('path');
  await page.getByRole('button', { name: t('build.cat.path') }).click();
  await page.getByRole('button', { name: defName('path', 'dirt') }).first().click();
  await page.mouse.click(GATE.x, GATE.y);
  await page.mouse.click(BESIDE_HABITAT.x, BESIDE_HABITAT.y);

  await step('pair');
  await button(page, t('build.done')).click();
  await page.keyboard.press('Escape');
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  await button(page, t('sex.m')).first().click();
  await button(page, t('sex.f')).first().click();

  await step('stock');
  await page.keyboard.press('k');
  const smallest = page.getByRole('button', { name: t('stockPanel.buy', { amount: 10 }) });
  await smallest.nth(0).click();
  await smallest.nth(1).click();

  await step('care');
  await page.keyboard.press('Escape');
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  await page.getByRole('button', { name: t('care.feed') }).last().click();
  await page.getByRole('button', { name: t('care.water') }).last().click();
  // Both cares reach level 2, where the first shop opens.
  await button(page, t('levelUp.ok')).click();

  await step('collect');
  await button(page, t('firstSteps.skip')).click();
  await expect(page.getByRole('heading', { name: t('firstStep.collect') })).toHaveCount(0);
  await expect.poll(async () => (await storedGame(page))?.firstSteps).toBeNull();

  // The goals take over from the first steps.
  await page.getByRole('button', { name: t('goal.opening.species') }).click();
  await page.getByRole('button', { name: defName('species', 'alpaca') }).first().click();
  await expect(button(page, t('goals.pickOther'))).toBeVisible();
  await expect.poll(async () => (await storedGame(page))?.goals.own).toEqual({ kind: 'species', id: 'alpaca' });
});

test('a second tab does not run the game', async ({ page, context }) => {
  await openGame(page);
  const second = await context.newPage();
  await second.goto('/');
  await expect(second.getByText(t('boot.locked'))).toBeVisible();
});

test('an exported save can be imported, and the game it replaced is kept', async ({ page }) => {
  await openGame(page);
  await button(page, t('settings.title')).click();
  const downloading = page.waitForEvent('download');
  await button(page, t('settings.export')).click();
  const exported = JSON.parse(await readFile(await (await downloading).path(), 'utf8')) as GameState;
  const file = JSON.stringify({ ...exported, coins: 7777 });
  await page.locator('input[type=file]').setInputFiles({ name: 'zoo.json', mimeType: 'application/json', buffer: Buffer.from(file) });
  await button(page, t('settings.confirm')).click();
  await expect(page.getByText(t('settings.imported'))).toBeVisible();
  expect((await storedGame(page))?.coins).toBe(7777);
  await expect(page.getByText(t('settings.copyInfo', { level: 1, coins: exported.coins }))).toBeVisible();
});

test('an unreadable save is left alone until the player asks for a new game, and stays available after', async ({ page }) => {
  await storeBeforeStart(page, '{not a save');
  await page.goto('/');
  await expect(page.getByText(t('recovery.title'))).toBeVisible();
  expect(await storedText(page)).toBe('{not a save');

  await button(page, t('recovery.newGame')).click();
  await gameLoaded(page);
  await expect.poll(async () => (await storedText(page))?.startsWith('{"version"')).toBe(true);
  await button(page, t('settings.title')).click();
  await expect(page.getByText(t('settings.unreadable'))).toBeVisible();
});

test('a browser without WebGL 2 gets an explanation instead of a blank page', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/');
  await expect(page.getByText(t('crash.noWebglTitle'))).toBeVisible();
});

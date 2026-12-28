import { readFile } from 'node:fs/promises';
import type { BrowserContext, Page, Route } from '@playwright/test';
import { expect } from '@playwright/test';
import { ALL_GENES, ALL_SPECIES, CARE_TYPES, ENTRANCE, EQUIPMENT_UNLOCK_LEVEL, FIRST_STEPS, HOUR_MS, SAFARI_CHOICE_PREMIUM, SAFARI_FUEL, SAFARI_SIZE, SAFARI_START, equipmentCost, getArea, getHabitat, getShop, getSpecies, nextHoliday, steerPremium, type AreaId, type CareType, type FirstStep, type TraitId } from '../src/data';
import { signIn } from '../server/accounts';
import { handle } from '../server/app';
import { localDb } from '../server/localDb';
import { SAVE_VERSION, advanceTime, albumOf, createNewGame, fillCost, safariChoices, safariQuarry, type GameState, type HabitatObj } from '../src/game';
import { testAnimal, testHabitat, testPath } from '../src/game/testAnimal';
import { factsOf } from '../src/i18n/facts';
import { defName, formatDate, t } from '../src/i18n/t';
import { QUALITIES } from '../src/render/quality';
import { helpLines } from '../src/ui/help';
import { knownStock } from '../src/ui/relevantStock';
import { variantName } from '../src/ui/variantName';
import { BESIDE_HABITAT, GATE, IN_THE_BAY, MAIN_BUILDING, MAP_MIDDLE, ON_THE_BROOK, button, gameLoaded, openGame, storeBeforeStart, storedGame, storedText, test } from './zoo';

/** The goat's page in the animal book; the ibex's Hungarian name ends the same way. */
const GOAT = new RegExp(`^${defName('species', 'goat')}`);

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
  // Noon: a zoo's first animals come hungry, as if last fed hours ago. Soon after midnight UTC that would be yesterday, the
  // feeding would pay double XP, more than a new player gets.
  await page.addInitScript(() => {
    const real = Date.now.bind(Date);
    const start = real();
    const noon = new Date(start).setUTCHours(12, 0, 0, 0);
    Date.now = () => real() - start + noon;
  });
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

  // Laying the path is over by itself, so the habitat takes the click the step asks for.
  await step('pair');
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
  // The first feeding reaches level 2, where the first shop opens.
  await button(page, t('levelUp.ok')).click();
  await page.getByRole('button', { name: t('care.water') }).last().click();

  await step('collect');
  await button(page, t('firstSteps.skip')).click();
  await button(page, t('firstSteps.skipSure')).click();
  await expect(page.getByRole('heading', { name: t('firstStep.collect') })).toHaveCount(0);
  await expect.poll(async () => (await storedGame(page))?.firstSteps).toBeNull();

  // The goals take over from the first steps.
  await page.getByRole('button', { name: t('goal.opening.species') }).click();
  await page.getByRole('button', { name: defName('species', 'alpaca') }).first().click();
  await expect(button(page, t('goals.pickOther'))).toBeVisible();
  await expect.poll(async () => (await storedGame(page))?.goals.own).toEqual({ kind: 'species', id: 'alpaca' });
});

test('waiting for the first cub the card names a goal, and the cub is celebrated before the levels it brings', async ({ page }) => {
  const now = Date.now();
  const start = createNewGame(now, 'e2e', 1);
  const pair = [testAnimal(11, 'zebra', 'm'), testAnimal(12, 'zebra', 'f')];
  const meters = Object.fromEntries(CARE_TYPES.map((c) => [c, { lastFilledAt: now }])) as HabitatObj['meters'];
  const pairing = { maleId: 11, femaleId: 12, endsAt: now + 15_000 };
  const firstSteps = FIRST_STEPS.filter((s) => s !== 'cub');
  await storeBeforeStart(
    page,
    JSON.stringify({ ...start, level: 2, firstSteps, objects: [testHabitat(1, pair, { x: 7, y: 6, meters, pairing })], nextId: 100 }),
  );
  await openGame(page);
  await expect(page.getByText(t('firstSteps.meanwhile', { goal: t('goal.opening.species') }))).toBeVisible();

  const cub = page.getByRole('dialog', { name: t('firstCub.title') });
  await expect(cub).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await cub.getByRole('button', { name: t('firstCub.open') }).click();
  await page.getByRole('dialog', { name: t('levelUp.title') }).getByRole('button', { name: t('levelUp.ok') }).click();
  // The message of the last step waited for the dialogs.
  await expect(page.getByText(t('firstStep.cub'), { exact: false }).last()).toBeVisible();
  // The game saves a moment after the birth.
  const born = async () => (await storedGame(page))?.objects.flatMap((o) => (o.kind === 'habitat' ? o.animals : [])).find((a) => a.motherId !== null)?.name;
  await expect.poll(born).toBeTruthy();
  await expect(page.getByRole('heading', { name: await born() })).toBeVisible();
});

test('a second tab does not run the game', async ({ page, context }) => {
  await openGame(page);
  const second = await context.newPage();
  await second.goto('/');
  await expect(second.getByText(t('boot.locked'))).toBeVisible();
});

/** Unfolds the earlier saves in the open settings. */
const openCopies = (page: Page) => page.getByText(/^Korábbi mentések \(\d+\)$/).click();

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
  await openCopies(page);
  // The day's first save leaves a daily copy beside it, of the same zoo.
  const copy = page.getByText(t('settings.copy.beforeImport', { date: '' })).locator('xpath=..');
  await expect(copy.getByText(t('settings.copyInfo', { level: 1, coins: exported.coins }))).toBeVisible();
});

test('an import ends what was being moved, as its number is another object in the new park', async ({ page }) => {
  const now = Date.now();
  const save = (objects: GameState['objects']) => JSON.stringify({ ...createNewGame(now, 'e2e', 1), level: 5, firstSteps: null, objects, nextId: 100 });
  await storeBeforeStart(page, save([testHabitat(1, [], { x: 7, y: 6 })]));
  await openGame(page);
  await page.keyboard.press('a');
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  const picked = page.getByText(t('move.placeHint', { name: defName('habitat', 'savanna') }));
  await expect(picked).toBeVisible();
  await button(page, t('settings.title')).click();
  const other = save([{ id: 1, kind: 'shop', x: 12, y: 7, defId: 'feedingStation', lastCollectedAt: now }]);
  await page.locator('input[type=file]').setInputFiles({ name: 'other.json', mimeType: 'application/json', buffer: Buffer.from(other) });
  await button(page, t('settings.confirm')).click();
  await expect(page.getByText(t('settings.imported'))).toBeVisible();
  await expect(picked).toHaveCount(0);
  await expect(page.getByText(t('move.title'), { exact: true })).toHaveCount(0);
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
  await openCopies(page);
  await expect(page.getByText(t('settings.unreadable'))).toBeVisible();
});

test('a park saved by a newer version of the game asks for a reload and stays as it is', async ({ page }) => {
  const newer = JSON.stringify({ ...createNewGame(Date.now(), 'e2e', 1), version: SAVE_VERSION + 1 });
  await storeBeforeStart(page, newer);
  await page.goto('/');
  await expect(page.getByText(t('newer.title'))).toBeVisible();
  await expect(button(page, t('newer.reload'))).toBeVisible();
  await expect(button(page, t('recovery.newGame'))).toHaveCount(0);
  expect(await storedText(page)).toBe(newer);
});

test('a browser without WebGL 2 gets an explanation instead of a blank page', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/');
  await expect(page.getByText(t('crash.noWebglTitle'))).toBeVisible();
});

test('a player who was away gets the waiting coins, the new cub and a first thing to do on one card', async ({ page }) => {
  // Nine hours away; the pairing ended meanwhile, and the zoo's first pairing always succeeds.
  const then = Date.now() - 9 * HOUR_MS;
  const start = createNewGame(then, 'e2e', 1);
  const pair = [testAnimal(11, 'zebra', 'm'), testAnimal(12, 'zebra', 'f')];
  const meters = Object.fromEntries(CARE_TYPES.map((c) => [c, { lastFilledAt: then }])) as HabitatObj['meters'];
  const pairing = { maleId: 11, femaleId: 12, endsAt: then + HOUR_MS };
  const objects = [testHabitat(1, pair, { x: 7, y: 6, meters, pairing }), ...[8, 9, 10, 11, 12, 13].map((y, i) => testPath(30 + i, 7, y))];
  const stock = { ...start.stock, grass: 100, water: 100 };
  await storeBeforeStart(page, JSON.stringify({ ...start, level: 20, firstSteps: null, nextId: 100, objects, stock }));
  await openGame(page);

  // The park's first cub is celebrated before the card.
  await page.getByRole('dialog', { name: t('firstCub.title') }).getByRole('button', { name: t('levelUp.ok') }).click();
  const card = page.getByRole('dialog', { name: t('away.title') });
  await expect(card.getByText(t('away.hours', { hours: 9 }))).toBeVisible();
  await button(page, t('away.collect')).click();
  await expect(card.getByText(t('away.collected'))).toBeVisible();
  await expect.poll(async () => (await storedGame(page))?.coins ?? 0).toBeGreaterThan(start.coins);

  // The cub's row opens its sheet.
  const cub = (await storedGame(page))?.objects.flatMap((o) => (o.kind === 'habitat' ? o.animals : [])).find((a) => a.id === 100);
  await card.getByRole('button', { name: cub?.name }).click();
  await expect(card).toHaveCount(0);
  await expect(page.getByRole('textbox')).toHaveValue(cub?.name ?? '');

  // Nothing new since: a reload does not greet the player again.
  await page.reload();
  await gameLoaded(page);
  await expect(card).toHaveCount(0);
});

test('the first click on starts the sound, and muting it outlasts a reload', async ({ page }) => {
  // Every sound that starts: only the ambience repeats.
  await page.addInitScript(() => {
    const started: string[] = [];
    const contexts: AudioContext[] = [];
    Object.assign(window, { started, contexts });
    window.AudioContext = class extends AudioContext {
      constructor() {
        super();
        contexts.push(this);
      }
    };
    window.AudioBufferSourceNode = class extends AudioBufferSourceNode {
      override start(...args: [number?, number?, number?]) {
        started.push(this.loop ? 'ambience' : 'effect');
        super.start(...args);
      }
    };
  });
  const started = () => page.evaluate(() => (window as unknown as { started: string[] }).started);
  const playing = () => page.evaluate(() => (window as unknown as { contexts: AudioContext[] }).contexts.map((c) => c.state));
  const loaded = page.waitForResponse((r) => new URL(r.url()).pathname === '/sounds/click.mp3');
  await openGame(page);
  // Loaded before the first click, so that click is heard.
  await loaded;
  await expect.poll(started).toEqual(['ambience']);

  await button(page, t('settings.title')).click();
  await expect.poll(started).toEqual(['ambience', 'effect']);
  expect(await playing()).toEqual(['running']);

  const mute = page.getByRole('switch', { name: t('sound.mute', { key: 'M' }) });
  await expect(mute).not.toBeChecked();

  await page.keyboard.press('m');
  await expect(mute).toBeChecked();
  await expect.poll(playing).toEqual(['suspended']);
  await page.reload();
  await gameLoaded(page);
  await button(page, t('settings.title')).click();
  await expect(mute).toBeChecked();
});

test('a sweep tool cares for every habitat a drag passes, and tidies the main building', async ({ page }) => {
  // Two habitats side by side (the first at MAP_MIDDLE) whose animals were last cared for two days ago. The player was
  // here just now (playedAt), so no card greets them.
  const then = Date.now() - 2 * 24 * HOUR_MS;
  const start = createNewGame(then, 'e2e', 1);
  const pair = (id: number) => [testAnimal(id, 'zebra', 'm'), testAnimal(id + 1, 'zebra', 'f')];
  const meters = Object.fromEntries(CARE_TYPES.map((c) => [c, { lastFilledAt: then }])) as HabitatObj['meters'];
  const objects = [
    testHabitat(1, pair(11), { x: 7, y: 6, meters }),
    testHabitat(2, pair(21), { x: 10, y: 6, meters }),
    ...[8, 9, 10, 11, 12, 13].map((y, i) => testPath(30 + i, 7, y)),
  ];
  const stock = { ...start.stock, grass: 100, water: 0 };
  await storeBeforeStart(page, JSON.stringify({ ...start, playedAt: Date.now(), level: 20, firstSteps: null, nextId: 100, objects, stock }));
  await openGame(page);
  const filledToday = async (care: CareType) =>
    (await storedGame(page))?.objects.flatMap((o) => (o.kind === 'habitat' && o.meters[care].lastFilledAt > then ? [o.id] : []));
  const sweep = async () => {
    await page.mouse.move(MAP_MIDDLE.x, MAP_MIDDLE.y);
    await page.mouse.down();
    await page.mouse.move(MAP_MIDDLE.x + 72, MAP_MIDDLE.y + 41, { steps: 12 });
    await page.mouse.up();
  };

  await page.keyboard.press('1');
  await expect(page.locator('[data-sweep]')).toHaveCount(2);
  await sweep();
  await expect(page.locator('[data-sweep]')).toHaveCount(0);
  await expect.poll(() => filledToday('feed')).toEqual([1, 2]);

  // Without water nothing happens, and the game says so once.
  await button(page, t('sweep.water')).click();
  // Looked for while the drag runs: on a slow machine the drag can outlast the message (TOAST_MS).
  await Promise.all([expect(page.getByText(t('sweep.short', { item: defName('stock', 'water') }))).toHaveCount(1), sweep()]);
  expect(await filledToday('water')).toEqual([]);

  const coins = (await storedGame(page))?.coins ?? 0;
  await page.keyboard.press('5');
  await page.mouse.move(MAIN_BUILDING.x + 90, MAIN_BUILDING.y - 50);
  await page.mouse.down();
  await page.mouse.move(MAIN_BUILDING.x, MAIN_BUILDING.y, { steps: 12 });
  await page.mouse.up();
  await expect.poll(async () => (await storedGame(page))?.coins ?? 0).toBeGreaterThan(coins);

  // Escape puts the tool away: a click opens the habitat again.
  await page.keyboard.press('Escape');
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  await expect(page.getByText(t('habitatPanel.animals', { count: 2, max: 6 }))).toBeVisible();
});

test('one button fills every stock item, and says what is missing when the coins are too few', async ({ page }) => {
  const now = Date.now();
  const start = createNewGame(now, 'e2e', 1);
  const poor = { ...start, level: 9, firstSteps: null, coins: 100, stock: { ...start.stock, water: 0 } };
  await storeBeforeStart(page, JSON.stringify(poor));
  await openGame(page);
  await page.keyboard.press('k');
  const fill = page.getByRole('button', { name: new RegExp(`^${t('stockPanel.fillAll')}`) });
  await expect(fill).toBeDisabled();
  const cost = fillCost(poor, knownStock(poor));
  await expect(fill).toContainText(t('stockPanel.short', { coins: cost - 100 }));

  const rich = JSON.stringify({ ...poor, coins: cost + 50 });
  await button(page, t('settings.title')).click();
  await page.locator('input[type=file]').setInputFiles({ name: 'rich.json', mimeType: 'application/json', buffer: Buffer.from(rich) });
  await button(page, t('settings.confirm')).click();
  await expect(page.getByText(t('settings.imported'))).toBeVisible();
  await page.keyboard.press('k');
  await fill.click();
  await expect(button(page, t('stockPanel.allFull'))).toBeDisabled();
  await expect(page.getByText(t('toast.stockFilled'))).toBeVisible();
  await expect.poll(async () => (await storedGame(page))?.coins).toBe(50);
});

test('a shop collects on a click while it has coins, and tells about itself when it has none', async ({ page }) => {
  // At the end of the path; its first coins have just come in.
  const start = createNewGame(Date.now(), 'e2e', 1);
  const shop = { id: 1, kind: 'shop', x: 8, y: 8, defId: 'feedingStation', lastCollectedAt: Date.now() - getShop('feedingStation').periodMs } as const;
  const objects = [shop, ...[8, 9, 10, 11, 12, 13].map((y, i) => testPath(30 + i, 7, y))];
  await storeBeforeStart(page, JSON.stringify({ ...start, level: 20, firstSteps: null, nextId: 100, objects }));
  await openGame(page);
  const shopTile = [MAP_MIDDLE.x, MAP_MIDDLE.y + 25] as const;

  await page.mouse.click(...shopTile);
  // More than the shop's own coins: a goal may be reached by them.
  await expect.poll(async () => (await storedGame(page))?.coins ?? 0).toBeGreaterThanOrEqual(start.coins + getShop('feedingStation').earn);
  await expect(page.getByText(t('shopPanel.full'))).toHaveCount(0);

  await page.mouse.click(...shopTile);
  await expect(page.getByText(t('shopPanel.full'))).toBeVisible();
  await page.getByRole('button', { name: t('shopPanel.sell') }).click();
  await expect(page.getByText(t('shopPanel.full'))).toHaveCount(0);
  await expect.poll(async () => (await storedGame(page))?.objects.some((o) => o.id === 1)).toBe(false);
});

test('a habitat gets the equipment its species likes best, and keeps it after a reload', async ({ page }) => {
  const start = createNewGame(Date.now(), 'e2e', 1);
  const animals = [testAnimal(2, 'raccoon', 'f'), testAnimal(3, 'raccoon', 'f')];
  const habitat = testHabitat(1, animals, { x: 7, y: 6, defId: 'forest' });
  const save = { ...start, level: EQUIPMENT_UNLOCK_LEVEL, coins: 50_000, firstSteps: null, nextId: 100, objects: [habitat] };
  await storeBeforeStart(page, JSON.stringify(save));
  await openGame(page);
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  await page.getByRole('button', { name: defName('equipment', 'climber') }).click();
  await expect(page.getByText(t('habitatPanel.equipped'))).toBeVisible();
  const cost = equipmentCost(getHabitat('forest'), getSpecies('raccoon'));
  const equipment = async () => (await storedGame(page))?.objects.find((o): o is HabitatObj => o.kind === 'habitat')?.equipment;
  await expect.poll(equipment).toEqual({ kind: 'climber', cost });
  await page.reload();
  await gameLoaded(page);
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  await expect(page.getByText(t('habitatPanel.equipped'))).toBeVisible();
  await expect(page.getByText(t('info.equipment', { factor: 1.2 }))).toBeVisible();
});

test('the first cub of a colour variant is celebrated, and the animal book keeps it', async ({ page }) => {
  // Two silver fox carriers whose pairing ended while the page was closed; a seed is looked for whose cub is silver.
  const now = Date.now();
  const carrier = (id: number, sex: 'm' | 'f') => ({ ...testAnimal(id, 'fox', sex), genes: { silverFox: 1 as const }, geneTested: true });
  const meters = Object.fromEntries(CARE_TYPES.map((c) => [c, { lastFilledAt: now }])) as HabitatObj['meters'];
  const pairing = { maleId: 11, femaleId: 12, endsAt: now - 60_000 };
  const zoo = (seed: number): GameState => ({
    ...createNewGame(now - HOUR_MS, 'e2e', seed),
    playedAt: now,
    level: 20,
    firstSteps: null,
    nextId: 100,
    objects: [testHabitat(1, [carrier(11, 'm'), carrier(12, 'f')], { x: 7, y: 6, meters, pairing })],
  });
  const silver = (s: GameState) => albumOf(advanceTime(s, now).state).variants.has('silverFox');
  const seed = Array.from({ length: 200 }, (_, i) => i).find((i) => silver(zoo(i)));
  if (seed === undefined) throw new Error('no seed gives a silver cub');
  await storeBeforeStart(page, JSON.stringify(zoo(seed)));
  await openGame(page);

  const party = page.getByRole('dialog', { name: 'Ezüstróka' });
  await expect(party.getByText(t('newVariant.count', { count: 1, all: ALL_GENES.length }))).toBeVisible();
  await party.getByRole('button', { name: t('levelUp.ok') }).click();
  await expect(party).toHaveCount(0);

  await page.keyboard.press('f');
  await page.getByRole('button', { name: defName('species', 'fox') }).click();
  await expect(page.getByText(factsOf('fox')[0]!)).toBeVisible();
  await expect(page.getByText(t('album.step.pair', { male: 'Teszt', female: 'Teszt' }))).toHaveCount(0);
  await button(page, t('album.back')).click();
  await expect(page.getByText(t('album.progress', { species: 1, allSpecies: ALL_SPECIES.length, variants: 1, allVariants: ALL_GENES.length }))).toBeVisible();
  // A second page after coming back from the first one.
  await page.getByRole('button', { name: GOAT }).click();
  await expect(page.getByText(factsOf('goat')[0]!)).toBeVisible();
});

test('a finished page of the animal book gives a golden statue, which stands after a reload and opens its page', async ({ page }) => {
  // Goats have no colour variant, so a cub finishes their page.
  const now = Date.now();
  const cub = { ...testAnimal(13, 'goat', 'f'), motherId: 12, fatherId: 11 };
  const objects = [testHabitat(1, [testAnimal(11, 'goat', 'm'), testAnimal(12, 'goat', 'f'), cub], { x: 4, y: 4 })];
  await storeBeforeStart(page, JSON.stringify({ ...createNewGame(now, 'e2e', 1), playedAt: now, level: 20, firstSteps: null, nextId: 100, objects }));
  await openGame(page);

  await page.keyboard.press('f');
  await page.getByRole('button', { name: GOAT }).click();
  await button(page, t('album.placeTrophy')).click();
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  await expect(page.getByText(t('album.rewardStands'))).toBeVisible();
  await expect.poll(async () => (await storedGame(page))?.objects.some((o) => o.kind === 'trophy' && o.defId === 'goat')).toBe(true);

  await page.reload();
  await gameLoaded(page);
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  await expect(page.getByText(t('album.rewardStands'))).toBeVisible();
});

test('a click puts down one decoration, wherever on its tile it lands', async ({ page }) => {
  await storeBeforeStart(page, JSON.stringify({ ...createNewGame(Date.now(), 'e2e', 1), level: 20, coins: 100_000, firstSteps: null }));
  await openGame(page);
  await page.keyboard.press('e');
  await button(page, t('build.cat.decor')).click();
  await page.getByRole('button', { name: defName('decor', 'bush') }).first().click();
  const spots = Array.from({ length: 6 }, (_, i) => ({ x: 450 + i * 80, y: 340 + i * 5 }));
  // The placement bar says the same of the tile just taken; a second command would show it as a toast, which soon goes by itself.
  const refused = page.locator('[aria-live]').getByText(t('error.occupied'));
  for (const s of spots) {
    await page.mouse.click(s.x, s.y);
    expect(await refused.count()).toBe(0);
  }
  await expect.poll(async () => (await storedGame(page))?.objects.filter((o) => o.kind === 'decor').length).toBe(spots.length);
});

test('the park gets a card and a cake on its birthday, even if the player comes weeks later', async ({ page }) => {
  const now = Date.now();
  const opened = now - 380 * 24 * HOUR_MS;
  await storeBeforeStart(page, JSON.stringify({ ...createNewGame(opened, 'e2e', 1), playedAt: now, level: 20, firstSteps: null }));
  await openGame(page);
  await expect(page.getByRole('heading', { name: t('birthday.title') })).toBeVisible();
  await button(page, t('birthday.place')).click();
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  await expect(page.getByText(t('birthday.stands'))).toBeVisible();
  expect(await page.getByText(t('error.cakeStands')).count()).toBe(0);
  const cakes = async () => (await storedGame(page))?.objects.flatMap((o) => (o.kind === 'birthday' ? [o.defId] : []));
  await expect.poll(cakes).toEqual(['1']);

  await page.reload();
  await gameLoaded(page);
  await expect(page.getByRole('heading', { name: t('birthday.title') })).toHaveCount(0);
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  await expect(page.getByText(t('birthday.stands'))).toBeVisible();
});

test('the seasons can be switched off, and the browser remembers it', async ({ page }) => {
  await openGame(page);
  await button(page, t('settings.title')).click();
  await page.getByRole('switch', { name: t('season.always') }).click();
  await expect(page.getByRole('switch', { name: t('season.always') })).toBeChecked();
  await page.reload();
  await gameLoaded(page);
  await button(page, t('settings.title')).click();
  await expect(page.getByRole('switch', { name: t('season.always') })).toBeChecked();
});

test('the decorations of a holiday are sold while it is on, and tell when they return after', async ({ page }) => {
  // The first of July: no holiday is on, and Halloween is the next one.
  const shiftTo = (at: number) => page.addInitScript((to) => {
    const real = Date.now.bind(Date);
    const start = real();
    Date.now = () => real() - start + to;
  }, at);
  const summer = new Date(2027, 6, 1, 12).getTime();
  const halloween = nextHoliday('halloween', summer);
  await shiftTo(summer);
  await storeBeforeStart(page, JSON.stringify({ ...createNewGame(summer, 'e2e', 1), coins: 1000, firstSteps: null }));
  await openGame(page);
  const openDecorations = async () => {
    await page.keyboard.press('e');
    await button(page, t('build.cat.decor')).click();
  };
  const card = page.getByRole('button', { name: defName('decor', 'jackOLantern') });
  await openDecorations();
  await expect(card).toBeDisabled();
  await expect(page.getByText(t('build.holidayNext', { date: formatDate(halloween) }))).toBeVisible();

  await shiftTo(halloween + HOUR_MS);
  await page.reload();
  await gameLoaded(page);
  await openDecorations();
  await card.click();
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  await expect.poll(async () => (await storedGame(page))?.objects.some((o) => o.kind === 'decor' && o.defId === 'jackOLantern')).toBe(true);
});

test('a shop is turned while it is placed, and again where it stands', async ({ page }) => {
  const start = createNewGame(Date.now(), 'e2e', 1);
  await storeBeforeStart(page, JSON.stringify({ ...start, level: 20, coins: 100_000, firstSteps: null }));
  await openGame(page);
  const turn = async () => (await storedGame(page))?.objects.flatMap((o) => (o.kind === 'shop' ? [o.turn] : []));
  const turnButton = page.getByRole('button', { name: t('build.turn') });

  await page.keyboard.press('e');
  await button(page, t('build.cat.shop')).click();
  await page.getByRole('button', { name: defName('shop', 'feedingStation') }).first().click();
  await page.keyboard.press('r');
  await turnButton.click();
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  await expect.poll(turn).toEqual([2]);

  // Moving: nothing to turn until something is picked; then it turns at once, with no click on a new place.
  await page.keyboard.press('a');
  await expect(turnButton).toHaveCount(0);
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  await turnButton.click();
  await expect.poll(turn).toEqual([3]);
  await page.keyboard.press('r');
  await expect.poll(turn).toEqual([0]);
});

test('visitors stop to look, show what they think, and the clicked one says a sentence', async ({ page }) => {
  // One long path with an inhabited habitat, and neither food nor a bench: visitors like the animals and miss the rest.
  const now = Date.now();
  const meters = Object.fromEntries(CARE_TYPES.map((c) => [c, { lastFilledAt: now }])) as Record<CareType, { lastFilledAt: number }>;
  const zebras = [11, 12, 13].map((id) => ({ ...testAnimal(id, 'zebra', id === 11 ? 'm' : 'f'), name: 'Bodza' }));
  const pond = (id: number, x: number, y: number) => ({ id, kind: 'decor' as const, defId: 'pond', x, y, fill: 0 });
  const objects = [
    testHabitat(1, zebras, { x: ENTRANCE.x + 1, y: 12, meters }),
    ...Array.from({ length: 12 }, (_, i) => testPath(20 + i, ENTRANCE.x, ENTRANCE.y - 1 - i)),
    pond(2, ENTRANCE.x + 1, 8),
    pond(3, ENTRANCE.x + 1, 5),
  ];
  await storeBeforeStart(page, JSON.stringify({ ...createNewGame(now, 'e2e', 1), playedAt: now, level: 20, firstSteps: null, nextId: 100, objects }));
  await openGame(page);

  const speech = page.locator('[data-speech]');
  await expect(async () => {
    const icon = await page.locator('[data-thought]').first().boundingBox({ timeout: 1000 });
    await page.mouse.click(icon!.x + icon!.width / 2, icon!.y + icon!.height / 2);
    await expect(speech).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 40_000 });
  const said = [t('visitor.want.food'), t('visitor.want.bench'), t('visitor.want.bin')];
  expect((await speech.textContent()) ?? '').toMatch(new RegExp(['Bodza', 'zebra', ...said].join('|')));

  // Nobody has a say while something is being built.
  await page.keyboard.press('e');
  await expect(page.locator('[data-thought], [data-speech]')).toHaveCount(0);
});

test('the park can be kept in daylight, and the browser remembers it', async ({ page }) => {
  await openGame(page);
  await button(page, t('settings.title')).click();
  const always = page.getByRole('switch', { name: t('day.always') });
  await expect(always).not.toBeChecked();
  await always.click();
  await expect(always).toBeChecked();
  await page.reload();
  await gameLoaded(page);
  await button(page, t('settings.title')).click();
  await expect(page.getByRole('switch', { name: t('day.always') })).toBeChecked();
});

test('the picture quality can be lowered, and stays so after a reload', async ({ page }) => {
  await openGame(page);
  const width = () => page.locator('canvas').first().evaluate((c) => (c as HTMLCanvasElement).width);
  await expect.poll(width).toBe(1280);
  await button(page, t('settings.title')).click();
  await button(page, t('quality.low')).click();
  await expect.poll(width).toBe(1280 * QUALITIES.low.maxDpr);
  await page.reload();
  await gameLoaded(page);
  await expect.poll(width).toBe(1280 * QUALITIES.low.maxDpr);
});

test('the text can be made larger, and the browser remembers it', async ({ page }) => {
  await openGame(page);
  await button(page, t('settings.title')).click();
  const width = async () => (await button(page, t('settings.export')).boundingBox())!.width;
  const normal = await width();
  await button(page, t('textSize.130')).click();
  await expect.poll(width).toBeGreaterThan(normal * 1.25);
  await page.reload();
  await gameLoaded(page);
  await button(page, t('settings.title')).click();
  await expect(button(page, t('textSize.130'))).toHaveAttribute('aria-pressed', 'true');
  expect(await width()).toBeGreaterThan(normal * 1.25);
});

test('with less motion the park stands still, as the operating system asks or as the player chooses', async ({ page }) => {
  // A park of decorations with visitors but without animals, always in daylight, so nothing else changes the picture.
  const now = Date.now();
  const path = Array.from({ length: 12 }, (_, i) => testPath(20 + i, ENTRANCE.x, ENTRANCE.y - 1 - i));
  const ponds = [2, 5, 8, 11].map((y, i) => ({ id: 40 + i, kind: 'decor' as const, defId: 'pond', x: ENTRANCE.x + 1, y, fill: 0 }));
  await page.addInitScript(() => localStorage.setItem('zoo-day', '{"alwaysDay":true}'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await storeBeforeStart(page, JSON.stringify({ ...createNewGame(now, 'e2e', 1), playedAt: now, level: 20, firstSteps: null, nextId: 100, objects: [...path, ...ponds] }));
  await openGame(page);
  const clip = { x: 300, y: 120, width: 600, height: 480 };
  const moves = async () => {
    const before = await page.screenshot({ clip });
    await page.waitForTimeout(700);
    return !before.equals(await page.screenshot({ clip }));
  };
  await expect.poll(moves, { timeout: 20_000 }).toBe(false);
  expect(await moves()).toBe(false);

  await button(page, t('settings.title')).click();
  await expect(page.getByRole('switch', { name: t('motion.less') })).toBeChecked();
  await page.getByRole('switch', { name: t('motion.less') }).click();
  await expect.poll(moves).toBe(true);
});

test('the loading screen shows its animals before the game arrives, and the files may be kept for good', async ({ page }) => {
  const addresses: URL[] = [];
  page.on('request', (r) => addresses.push(new URL(r.url())));
  let start = () => {};
  const held = new Promise<void>((resolve) => (start = resolve));
  await page.route('**/assets/*.js', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.getByText(t('boot.loading'))).toBeVisible();
  const herd = page.locator('.loading-herd img');
  await expect(herd).toHaveCount(5);
  await expect(page).toHaveTitle(t('game.name'));
  await expect(page.getByRole('img', { name: t('game.name') })).toBeVisible();
  await expect.poll(() => herd.evaluateAll((all) => all.every((img) => (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
  start();
  await gameLoaded(page);
  await expect(page.locator('#loading')).toHaveCount(0);

  // Every file but the page itself has its content's hash in its address (assetUrl, public/_headers); the server's answers are no files.
  const plain = addresses.filter((u) => u.protocol.startsWith('http') && u.pathname !== '/' && !u.pathname.startsWith('/api/'));
  expect(plain.length).toBeGreaterThan(20);
  expect(plain.filter((u) => !u.pathname.startsWith('/assets/') && !/^\?v=[0-9a-f]{8}$/.test(u.search)).map(String)).toEqual([]);

  await button(page, t('settings.title')).click();
  const licences = await page.request.get((await page.getByRole('link', { name: t('settings.creditsLibraries') }).getAttribute('href'))!);
  expect(await licences.text()).toContain('three');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'] });

  test('a card says once that the game is made for a computer, and copies its address', async ({ page }) => {
    await openGame(page);
    const card = page.getByRole('dialog', { name: t('touch.title') });
    await expect(card).toBeVisible();
    await button(page, t('touch.copy')).tap();
    await expect(page.getByText(t('touch.copied'))).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(new URL(page.url()).origin);
    await button(page, t('touch.ok')).tap();
    await expect(card).toHaveCount(0);
    await page.reload();
    await gameLoaded(page);
    await expect(card).toHaveCount(0);
  });
});

test('a signed-in player goes on with the same park on another device, and chooses when both were played', async ({ page, browser, baseURL }) => {
  // The game starts five times here. Only one page runs it at a time: each draws the whole scene on the processor.
  test.slow();
  const now = Date.now();
  const save = (coins: number) => JSON.stringify({ ...createNewGame(now, 'e2e', 1), playedAt: now, coins, level: 9, firstSteps: null });
  // The real server code with a database in memory; the cookie of the sign-in is added here, as Google cannot take part.
  const db = localDb();
  const connect = async (context: BrowserContext, person: string | null) => {
    const token = person && (await signIn(db, person, now));
    await context.route('**/api/**', async (route) => {
      const { url, method, body } = { url: route.request().url(), method: route.request().method(), body: route.request().postData() ?? undefined };
      const request = new Request(url, { method, body, headers: { Origin: new URL(url).origin, Cookie: token ? `__Host-session=${token}` : '' } });
      const answer = await handle(request, { DB: db, GOOGLE_CLIENT_ID: 'c', GOOGLE_CLIENT_SECRET: 's' }, { now: Date.now, fetch });
      await route.fulfill({ status: answer.status, contentType: 'application/json', body: await answer.text() });
    });
  };
  const uploaded = () => (db.sqlite.prepare('SELECT coins FROM parks').get() as { coins: number } | undefined)?.coins ?? null;
  const settings = (p: typeof page) => button(p, t('settings.title')).click();

  await connect(page.context(), 'person');
  await storeBeforeStart(page, save(1111));
  await page.goto('/?login=done');
  await gameLoaded(page);
  await expect.poll(uploaded).toBe(1111);
  expect(new URL(page.url()).search).toBe('');
  await settings(page);
  await expect(button(page, t('account.signOut'))).toBeVisible();
  // Played on without a connection, then left.
  const noConnection = (route: Route) => route.abort();
  await page.context().route('**/api/**', noConnection);
  await page.locator('input[type=file]').setInputFiles({ name: 'mine.json', mimeType: 'application/json', buffer: Buffer.from(save(3333)) });
  await button(page, t('settings.confirm')).click();
  await expect(page.getByText(t('settings.imported'))).toBeVisible();
  await expect.poll(async () => (await storedGame(page))?.coins).toBe(3333);
  await page.goto('/empty-page');
  await page.context().unroute('**/api/**', noConnection);
  expect(uploaded()).toBe(1111);

  // A new device: the park is there from the start.
  const context = await browser.newContext({ baseURL });
  await connect(context, 'person');
  const phone = await context.newPage();
  await phone.goto('/?login=done');
  await gameLoaded(phone);
  await expect.poll(async () => (await storedGame(phone))?.coins).toBe(1111);
  // Another game there, uploaded as the page goes out of sight.
  await settings(phone);
  await phone.locator('input[type=file]').setInputFiles({ name: 'other.json', mimeType: 'application/json', buffer: Buffer.from(save(2222)) });
  await button(phone, t('settings.confirm')).click();
  await expect(phone.getByText(t('settings.imported'))).toBeVisible();
  await phone.close({ runBeforeUnload: false });
  if (uploaded() !== 2222) {
    // A closed test page does not always send its last request; opened again it does.
    const again = await context.newPage();
    await openGame(again);
    await expect.poll(uploaded).toBe(2222);
  }
  await context.close();

  // Back on the first device both parks have moved on.
  await page.goto('/');
  const choice = page.getByRole('dialog', { name: t('choice.title') });
  await expect(choice).toBeVisible();
  await choice.getByRole('region', { name: t('choice.there') }).getByRole('button').click();
  await expect(choice).toHaveCount(0);
  await expect.poll(async () => (await storedGame(page))?.coins).toBe(2222);
  await gameLoaded(page);
  await settings(page);
  await openCopies(page);
  await expect(page.getByText(t('settings.copyInfo', { level: 9, coins: 3333 }))).toBeVisible();

  await button(page, t('account.delete')).click();
  await button(page, t('account.deleteSure')).click();
  await expect(button(page, t('account.signIn'))).toBeVisible();
  expect(uploaded()).toBeNull();
});

test.describe('without a connection', () => {
  test.use({ serviceWorkers: 'allow' });

  test('the game starts from the browser once it has been opened, and says when a new version arrives', async ({ page, context }) => {
    test.slow();
    await storeBeforeStart(page, JSON.stringify({ ...createNewGame(Date.now(), 'e2e', 1), playedAt: Date.now(), coins: 4321, firstSteps: null }));
    await openGame(page);
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null), { timeout: 60_000 }).toBe(true);
    await expect(page.getByText(t('update.text'))).toHaveCount(0);

    await context.setOffline(true);
    await page.reload();
    await gameLoaded(page);
    expect(await page.evaluate(() => navigator.onLine)).toBe(false);
    expect((await storedGame(page))?.coins).toBe(4321);
    // Every model and picture is there, not only what this park shows.
    const kept = await page.evaluate(async () => {
      return { caches: (await caches.keys()).length, files: (await (await caches.open('wildnest-files')).keys()).length };
    });
    expect(kept.caches).toBe(2);
    expect(kept.files).toBeGreaterThan(300);

    // A new worker on a page that runs the server's version says nothing; the page of a release after it does.
    await context.setOffline(false);
    const nextWorker = (address: string) =>
      page.evaluate(async (a) => {
        const taken = new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
        await navigator.serviceWorker.register(a);
        await taken;
      }, address);
    const asked = page.waitForResponse((r) => new URL(r.url()).pathname === '/');
    await nextWorker('/sw.js?same');
    await (await asked).finished();
    await page.waitForTimeout(500);
    await expect(page.getByText(t('update.text'))).toHaveCount(0);
    await context.route((url) => url.pathname === '/', (route) => route.fulfill({ contentType: 'text/html', body: '<p>next</p>' }));
    await nextWorker('/sw.js?next');
    await expect(page.getByText(t('update.text'))).toBeVisible();
    await context.unrouteAll();
    await button(page, t('update.start')).click();
    await expect(page.getByText(t('update.text'))).toHaveCount(0);
    await gameLoaded(page);
    expect((await storedGame(page))?.coins).toBe(4321);
  });
});

test('the sign-in is offered once, and the privacy page and the terms open', async ({ page }) => {
  const now = Date.now();
  await page.route('**/api/me', (route) => route.fulfill({ json: { available: true, account: null } }));
  await storeBeforeStart(page, JSON.stringify({ ...createNewGame(now, 'e2e', 1), playedAt: now, firstSteps: null }));
  await openGame(page);
  const offer = page.getByRole('dialog', { name: t('account.offerTitle') });
  await expect(offer.getByRole('button', { name: t('account.signIn') })).toBeVisible();
  await button(page, t('account.offerNo')).click();
  await expect(offer).toHaveCount(0);
  await page.reload();
  await gameLoaded(page);
  await button(page, t('settings.title')).click();
  await expect(button(page, t('account.signIn'))).toBeVisible();
  await expect(offer).toHaveCount(0);

  await page.goto('/adatvedelem.html');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('adatvédelmi');
  await page.goto('/feltetelek.html');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('feltételek');
});

test('dialogs come one after the other, and Tab stays in the open one', async ({ page }) => {
  const now = Date.now();
  await page.route('**/api/me', (route) => route.fulfill({ json: { available: true, account: null } }));
  await storeBeforeStart(page, JSON.stringify({ ...createNewGame(now - 380 * 24 * HOUR_MS, 'e2e', 1), playedAt: now, level: 20, firstSteps: null }));
  await openGame(page);
  const birthday = page.getByRole('dialog', { name: t('birthday.title') });
  const offer = page.getByRole('dialog', { name: t('account.offerTitle') });
  await expect(birthday).toBeVisible();
  await expect(offer).toHaveCount(0);
  for (const key of ['Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']) {
    await page.keyboard.press(key);
    expect(await birthday.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(birthday).toHaveCount(0);
  await expect(offer).toBeVisible();
});

test('a new game is asked twice, and the old zoo can be brought back', async ({ page }) => {
  const now = Date.now();
  await storeBeforeStart(page, JSON.stringify({ ...createNewGame(now, 'e2e', 1), playedAt: now, coins: 4321, level: 9, firstSteps: null }));
  await openGame(page);
  await button(page, t('settings.title')).click();
  await button(page, t('newGame.ask')).click();
  await button(page, t('newGame.first')).click();
  expect((await storedGame(page))?.level).toBe(9);
  await button(page, t('newGame.second')).click();
  await expect(page.getByText(t('newGame.started'))).toBeVisible();
  await expect.poll(async () => (await storedGame(page))?.level).toBe(1);

  await button(page, t('settings.title')).click();
  await openCopies(page);
  // The day's first save may have left a daily copy beside it, of the same zoo.
  const copy = page.getByText(t('settings.copy.beforeNew', { date: '' }));
  await copy.locator('xpath=../..').getByRole('button', { name: t('settings.restore') }).click();
  await button(page, t('settings.confirm')).click();
  await expect.poll(async () => (await storedGame(page))?.coins).toBe(4321);
});

test('an earlier save asks for its question in its own row, even at the end of a long list', async ({ page }) => {
  const now = Date.now();
  const save = (coins: number) => JSON.stringify({ ...createNewGame(now, 'e2e', 1), coins, firstSteps: null });
  await storeBeforeStart(page, save(1));
  await openGame(page);
  await button(page, t('settings.title')).click();
  for (const coins of [2, 3, 4]) {
    await page.locator('input[type=file]').setInputFiles({ name: `${coins}.json`, mimeType: 'application/json', buffer: Buffer.from(save(coins)) });
    await button(page, t('settings.confirm')).click();
    await expect.poll(async () => (await storedGame(page))?.coins).toBe(coins);
  }
  const start = async () => {
    await button(page, t('newGame.ask')).click();
    await button(page, t('newGame.first')).click();
    await button(page, t('newGame.second')).click();
    await expect.poll(async () => (await storedGame(page))?.level).toBe(1);
    await button(page, t('settings.title')).click();
  };
  await start();
  await start();
  await openCopies(page);
  await button(page, t('settings.restore')).last().click();
  await expect(button(page, t('settings.confirm'))).toBeInViewport();
  await button(page, t('settings.cancel')).click();
  await expect(button(page, t('settings.confirm'))).toHaveCount(0);
});

test('the help opens with its key and from the settings', async ({ page }) => {
  await openGame(page);
  await page.keyboard.press('h');
  await expect(page.getByText(helpLines('care', { level: 1, traits: [] })[0]!)).toBeVisible();
  await page.keyboard.press('h');
  await expect(page.getByText(helpLines('care', { level: 1, traits: [] })[0]!)).toHaveCount(0);
  await button(page, t('settings.title')).click();
  await button(page, t('settings.help', { key: 'H' })).click();
  await page.getByRole('button', { name: t('help.topic.keys') }).click();
  await expect(page.getByText(t('help.key.zoom'))).toBeVisible();
});

test('a level 45 park picks its traits, free at first and for coins after', async ({ page }) => {
  const start = createNewGame(Date.now(), 'e2e', 1);
  const pair = [testAnimal(10, 'zebra', 'f'), testAnimal(11, 'zebra', 'm')];
  const objects = [testPath(1, 7, 13), { ...testHabitat(2, pair), x: 5, y: 12 }];
  await storeBeforeStart(page, JSON.stringify({ ...start, level: 45, coins: 100_000, firstSteps: null, nextId: 100, objects }));
  await openGame(page);
  await button(page, t('traits.waiting')).click();
  const option = (id: TraitId) => page.getByRole('heading', { name: t(`trait.${id}`) }).locator('xpath=../../..').getByRole('button');
  // The third choice is still closed.
  await expect(option('market')).toHaveCount(0);
  await option('night').click();
  const game = async () => {
    const s = await storedGame(page);
    return s && { traits: s.traits, paid: s.coins < 100_000 };
  };
  await expect.poll(game).toEqual({ traits: ['night'], paid: false });
  await option('explorer').click();
  await expect(button(page, t('traits.waiting'))).toHaveCount(0);
  await option('family').click();
  await expect.poll(game).toEqual({ traits: ['explorer', 'family'], paid: true });
});

test('photo mode hides the interface, saves a picture, and Escape brings the game back', async ({ page }) => {
  await openGame(page);
  await page.keyboard.press('p');
  await expect(button(page, t('settings.title'))).toBeHidden();
  await button(page, t('photo.light.night')).click();
  // A click on the map does nothing: the main building's panel stays closed.
  await page.mouse.click(MAIN_BUILDING.x, MAIN_BUILDING.y);
  // The note is up for a moment only (NOTE_MS, PhotoBar), so it is watched for from before the shot, not after the file.
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    expect(page.getByText(t('photo.saved'))).toBeVisible(),
    page.keyboard.press(' '),
  ]);
  expect(download.suggestedFilename()).toMatch(/^zoo-foto-\d{4}-\d\d-\d\d-\d{6}\.png$/);
  const png = await readFile(await download.path());
  // The size of the view, from the PNG's header.
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1280, 720]);
  await page.keyboard.press('Escape');
  await expect(button(page, t('settings.title'))).toBeVisible();
  await expect(button(page, t('photo.exit'))).toHaveCount(0);
});

test('an area beside the plot is bought on its sign, built on, and is there after a reload', async ({ page }) => {
  const { unlockLevel, cost } = getArea('brook');
  const game: GameState = { ...createNewGame(Date.now(), 'e2e', 1), firstSteps: null, level: unlockLevel, coins: cost + 1000 };
  await storeBeforeStart(page, JSON.stringify(game));
  await openGame(page);
  const sign = (area: AreaId) => page.getByRole('button', { name: defName('area', area) });
  await expect(sign('brook')).toHaveCount(0);
  await page.getByRole('button', { name: t('hud.buildMode') }).click();

  // An area of a later level can be looked at, not bought.
  await sign('hilltop').click();
  await expect(page.getByRole('button', { name: t('area.buy') })).toBeDisabled();
  await page.keyboard.press('Escape');

  await sign('brook').click();
  await button(page, t('area.buy')).click();
  await expect(sign('brook')).toHaveCount(0);
  await expect(page.getByText(t('toast.areaBought', { area: defName('area', 'brook') }))).toBeVisible();
  await expect.poll(async () => (await storedGame(page))?.areas).toEqual(['brook']);

  await page.reload();
  await gameLoaded(page);
  await page.getByRole('button', { name: t('hud.buildMode') }).click();
  await page.getByRole('button', { name: defName('habitat', 'savanna') }).first().click();
  // The landscape stays: a click on it says so and builds nothing.
  await page.mouse.click(IN_THE_BAY.x, IN_THE_BAY.y);
  // The placement bar says it too, before or after the toast.
  await expect(page.getByText(t('error.landscape')).first()).toBeVisible();
  await page.mouse.click(ON_THE_BROOK.x, ON_THE_BROOK.y);
  await expect.poll(async () => (await storedGame(page))?.objects.map((o) => o.x < 0)).toEqual([true]);
});

test('a safari follows the tracks to an animal, waits over a reload, and the animal moves in', async ({ page }) => {
  const now = Date.now();
  const at = SAFARI_START;
  const animal = at - 2 * SAFARI_SIZE;
  const cards = Array.from({ length: SAFARI_SIZE ** 2 }, (_, i) => ({
    rough: false,
    hides: i === animal ? ('animal' as const) : i === at - SAFARI_SIZE ? ('tracks' as const) : ('nothing' as const),
    open: i === at,
  }));
  const zoo = createNewGame(now, 'e2e', 1);
  const trip = { region: 'highland' as const, geneId: 'silverFox', cards, at, fuel: SAFARI_FUEL, refilled: false, feed: 'meat' as const, coins: 0, feedGot: 0 };
  await storeBeforeStart(
    page,
    JSON.stringify({ ...zoo, level: 10, firstSteps: null, objects: [testHabitat(1, [], { defId: 'forest', x: 2, y: 2 })], nextId: 2, safari: { ...zoo.safari, trips: 0, trip } }),
  );
  await openGame(page);
  await page.keyboard.press('s');
  await button(page, t('safari.driveTo', { dir: t('safari.dir.0,-1'), cost: 1 })).click();
  await expect(page.getByText(t('safari.at.tracks', { dir: t('safari.dir.0,-1') }))).toBeVisible();
  await expect.poll(async () => (await storedGame(page))?.safari.trip?.at).toBe(at - SAFARI_SIZE);

  await page.reload();
  await gameLoaded(page);
  await page.keyboard.press('s');
  await expect(page.getByText(t('safari.fuel', { fuel: SAFARI_FUEL - 1 }))).toBeVisible();
  // The arrow keys drive while the board has the focus.
  await page.getByRole('group', { name: t('safari.board') }).focus();
  await page.keyboard.press('ArrowUp');
  await expect(page.getByText(t('safari.met', { species: defName('species', 'fox').toLocaleLowerCase('hu') }))).toBeVisible();
  await button(page, t('sex.f')).click();
  const animals = async () => (await storedGame(page))?.objects.flatMap((o) => (o.kind === 'habitat' ? o.animals.map((a) => [a.speciesId, a.sex, a.genes.silverFox]) : []));
  await expect.poll(animals).toEqual([['fox', 'f', 1]]);
  // No trip is left today.
  await expect(button(page, t('safari.start')).first()).toBeDisabled();
});

test('a habitat turns into the type where its animals are at home, and stays so after a reload', async ({ page }) => {
  const now = Date.now();
  const pair = [testAnimal(11, 'zebra', 'm'), testAnimal(12, 'zebra', 'f')];
  await storeBeforeStart(
    page,
    JSON.stringify({ ...createNewGame(now, 'e2e', 1), level: 5, firstSteps: null, objects: [testHabitat(1, pair, { x: 7, y: 6, defId: 'meadow' })], nextId: 100 }),
  );
  await openGame(page);
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  await page.getByRole('button', { name: t('habitatPanel.convert') }).click();
  await expect(page.getByText(t('habitatPanel.atHome', { pct: 25 }))).toBeVisible();
  const type = async () => (await storedGame(page))?.objects.map((o) => (o.kind === 'habitat' ? [o.defId, o.animals.length] : null));
  await expect.poll(type).toEqual([['savanna', 2]]);

  await page.reload();
  await gameLoaded(page);
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  await expect(page.getByText(t('habitatPanel.atHome', { pct: 25 }))).toBeVisible();
});

test('turning a habitat into a type where its animals are not at home asks first', async ({ page }) => {
  const now = Date.now();
  const zebras = [testAnimal(11, 'zebra', 'm'), testAnimal(12, 'zebra', 'f')];
  await storeBeforeStart(
    page,
    JSON.stringify({ ...createNewGame(now, 'e2e', 1), level: 5, firstSteps: null, objects: [testHabitat(1, zebras, { x: 7, y: 6 })], nextId: 100 }),
  );
  await openGame(page);
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  const type = async () => (await storedGame(page))?.objects.map((o) => (o.kind === 'habitat' ? o.defId : null));
  const meadow = page.getByRole('button', { name: new RegExp(`^${defName('habitat', 'meadow')}`) });
  const question = page.getByText(t('habitatPanel.convertHome', { pct: 25 }), { exact: false });
  await meadow.click();
  await expect(question).toBeInViewport();
  await button(page, t('settings.cancel')).click();
  await expect(question).toHaveCount(0);
  await expect(page.getByText(t('habitatPanel.atHome', { pct: 25 }))).toBeVisible();
  await meadow.click();
  await button(page, t('habitatPanel.convert')).click();
  await expect.poll(type).toEqual(['meadow']);
});

test('premium steers a gene, ends the pairing at once and chooses the animal of a safari', async ({ page }) => {
  const now = Date.now();
  const carrier = (id: number, sex: 'm' | 'f', name: string) => ({ ...testAnimal(id, 'fox', sex), name, genes: { silverFox: 1 as const, crossFox: 0 as const }, geneTested: true });
  const zoo = createNewGame(now, 'e2e', 1);
  await storeBeforeStart(
    page,
    JSON.stringify({
      ...zoo,
      level: 13,
      coins: 100_000,
      premium: 40,
      firstSteps: null,
      objects: [testHabitat(1, [carrier(11, 'm', 'Vuk'), carrier(12, 'f', 'Iny')], { defId: 'forest', x: 7, y: 6 })],
      nextId: 100,
    }),
  );
  await openGame(page);
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  await page.getByRole('button', { name: /Vuk/ }).click();
  await page.getByRole('button', { name: new RegExp(`^${variantName('silverFox')}`) }).click();
  await expect(page.getByText(t('animalPanel.variantChance', { variant: variantName('silverFox'), percent: 50 }))).toBeVisible();
  // The zoo's first pairing cannot fail.
  await page.getByRole('button', { name: /Iny/ }).click();
  await expect.poll(async () => (await storedGame(page))?.premium).toBe(40 - steerPremium(getSpecies('fox')));
  await page.getByRole('button', { name: new RegExp(t('premium.finish')) }).click();
  const animals = async () => (await storedGame(page))?.objects.flatMap((o) => (o.kind === 'habitat' ? o.animals : []));
  await expect.poll(async () => (await animals())?.length).toBe(3);
  expect((await animals())![2]!.genes.silverFox).toBeGreaterThan(0);

  await page.keyboard.press('Escape');
  await page.keyboard.press('s');
  await button(page, t('safari.choose')).click();
  const saved = (await storedGame(page))!;
  const choice = safariChoices(saved, 'highland').find((g) => g.id !== safariQuarry(saved, 'highland')?.id)!;
  await page.getByRole('button', { name: new RegExp(`^${variantName(choice.id)}`) }).click();
  await button(page, `${t('safari.start')} ${t('common.premium', { premium: SAFARI_CHOICE_PREMIUM })}`).click();
  await expect.poll(async () => (await storedGame(page))?.safari.trip?.geneId).toBe(choice.id);
});

test('the breeding centre takes a cub from its own list, and leads to a pair and back', async ({ page }) => {
  const now = Date.now();
  const cub = { ...testAnimal(13, 'zebra', 'f'), name: 'Csíkos', adultAt: now + 10 * HOUR_MS, motherId: 12, fatherId: 11 };
  const pair = [{ ...testAnimal(11, 'zebra', 'm'), name: 'Zénó' }, { ...testAnimal(12, 'zebra', 'f'), name: 'Zita' }];
  const centre = { id: 2, kind: 'centre', x: 7, y: 6, defId: 'breedingCentre', slots: [{ kind: 'nursery', job: null }] } as const;
  await storeBeforeStart(
    page,
    JSON.stringify({ ...createNewGame(now, 'e2e', 1), level: 13, coins: 9000, firstSteps: null, objects: [testHabitat(1, [...pair, cub], { x: 2, y: 2 }), centre], nextId: 100 }),
  );
  await openGame(page);
  // The house is drawn a little above and right of its tile's middle.
  await page.mouse.click(MAP_MIDDLE.x + 30, MAP_MIDDLE.y - 20);
  await page.getByRole('button', { name: /^Csíkos/ }).click();
  await expect(page.getByText(t('centre.cubs'))).toHaveCount(0);
  const jobs = async () => (await storedGame(page))?.objects.flatMap((o) => (o.kind === 'centre' ? o.slots.map((s) => s.job?.animalId) : []));
  await expect.poll(jobs).toEqual([13]);
  await button(page, 'Csíkos').click();
  await button(page, t('animalPanel.backToCentre')).click();

  await page.getByRole('button', { name: /^Zénó \+ Zita/ }).click();
  await expect(page.getByRole('heading', { name: 'Zénó' })).toBeVisible();
  await page.getByRole('button', { name: /^Zita.*esély/ }).click();
  await button(page, t('animalPanel.backToCentre')).click();
  await expect(page.getByText(t('centre.noPair'))).toBeVisible();
});

test('a starred animal keeps its place until the star comes off, and its sheet tells its life', async ({ page }) => {
  const now = Date.now();
  const mother = { ...testAnimal(11, 'fox', 'f'), name: 'Iny', bornAt: now - 5 * 24 * HOUR_MS };
  const cub = { ...testAnimal(12, 'fox', 'f'), name: 'Vuk', bornAt: now - 24 * HOUR_MS, motherId: 11, fatherId: 10 };
  await storeBeforeStart(
    page,
    JSON.stringify({ ...createNewGame(now, 'e2e', 1), level: 10, firstSteps: null, objects: [testHabitat(1, [mother, cub], { defId: 'forest', x: 7, y: 6 })], nextId: 100 }),
  );
  await openGame(page);
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  await page.getByRole('button', { name: /Iny/ }).click();
  await expect(page.getByText(t('animalPanel.storyArrived'))).toBeVisible();
  await expect(page.getByText(t('animalPanel.storyFirstCub', { name: 'Vuk' }))).toBeVisible();

  const star = button(page, t('animalPanel.star'));
  const sell = page.getByRole('button', { name: new RegExp(`^${t('animalPanel.sell')}`) });
  await star.click();
  await expect(sell).toBeDisabled();
  await expect(sell).toContainText(t('error.starred'));
  const starred = async () => (await storedGame(page))?.objects.flatMap((o) => (o.kind === 'habitat' ? o.animals.map((a) => a.starred ?? false) : []));
  await expect.poll(starred).toEqual([true, false]);

  await star.click();
  await expect(sell).toBeEnabled();
});

test('a feed running low says so on its pill, and a shop without room says so on its card', async ({ page }) => {
  const now = Date.now();
  // Level 12: six shop tiles, three of them taken, so the 2x2 restaurant has no room and a small shop has.
  const shops = [1, 3, 5].map((x, i) => ({ id: 20 + i, kind: 'shop' as const, x, y: 1, defId: 'feedingStation', lastCollectedAt: now }));
  const zebras = testHabitat(1, [testAnimal(11, 'zebra', 'm'), testAnimal(12, 'zebra', 'f')], { x: 7, y: 6 });
  const game = createNewGame(now, 'e2e', 1);
  await storeBeforeStart(page, JSON.stringify({ ...game, level: 12, firstSteps: null, stock: { ...game.stock, water: 100 }, objects: [zebras, ...shops], nextId: 100 }));
  await openGame(page);
  await expect(button(page, t('hud.stockItem', { item: defName('stock', 'water'), amount: 100, key: 'K' }))).toBeVisible();
  await button(page, t('hud.stockItemLow', { item: defName('stock', 'grass'), amount: 0, key: 'K' })).click();
  await expect(page.getByText(t('stockPanel.low'))).toHaveCount(1);

  await page.keyboard.press('e');
  await page.getByRole('button', { name: new RegExp(t('build.cat.shop')) }).click();
  const card = (id: string) => page.getByRole('button', { name: new RegExp(defName('shop', id)) });
  await expect(card('restaurant')).toBeDisabled();
  await expect(card('restaurant')).toContainText(t('build.shopNoRoom'));
  await expect(card('feedingStation')).toBeEnabled();
});

test('an empty habitat offers the open species first and keeps the later ones folded', async ({ page }) => {
  const now = Date.now();
  await storeBeforeStart(
    page,
    JSON.stringify({ ...createNewGame(now, 'e2e', 1), level: 6, firstSteps: null, objects: [testHabitat(1, [], { defId: 'forest', x: 7, y: 6 })], nextId: 100 }),
  );
  await openGame(page);
  await page.mouse.click(MAP_MIDDLE.x, MAP_MIDDLE.y);
  const names = page.getByText(new RegExp(`^(${['raccoon', 'zebra', 'fox'].map((id) => defName('species', id)).join('|')})$`));
  await expect(names).toHaveText([defName('species', 'raccoon'), defName('species', 'zebra')]);
  await page.getByRole('button', { name: /Később megnyíló fajok/ }).click();
  await expect(names).toHaveCount(3);
});

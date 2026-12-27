import { describe, expect, it } from 'vitest';
import { CARE_TYPES, HOUR_MS } from '../data';
import { createNewGame, type GameEvent, type GameState, type HabitatObj } from '../game';
import { testAnimal, testHabitat, testPath } from '../game/testAnimal';
import { awayAnimals, awayTip, isAwayNews, lastSeenText, waitingCoins } from './whileAway';

const NOW = 100 * 24 * HOUR_MS;
const filled = (hoursAgo: number) => Object.fromEntries(CARE_TYPES.map((c) => [c, { lastFilledAt: NOW - hoursAgo * HOUR_MS }])) as HabitatObj['meters'];
const zoo = (objects: GameState['objects'], over: Partial<GameState> = {}): GameState => ({ ...createNewGame(NOW, 'p1', 1), objects, ...over });
const pair = (id: number) => [testAnimal(id, 'zebra', 'm'), testAnimal(id + 1, 'zebra', 'f')];

describe('awayAnimals', () => {
  it('lists the cubs and finished centre jobs with the habitat of each, without the animals that are gone', () => {
    const state = zoo([testHabitat(1, pair(11)), testHabitat(2, pair(21))]);
    const events: GameEvent[] = [
      { type: 'born', habitatId: 1, animalId: 11, speciesId: 'zebra', name: 'A', xp: 1 },
      { type: 'pairingFailed', habitatId: 1 },
      // Moved since: it lives in habitat 2 now.
      { type: 'grownUp', habitatId: 1, animalId: 21 },
      { type: 'geneTested', habitatId: 1, animalId: 99 },
    ];
    expect(awayAnimals(state, events).map((n) => [n.type, n.animal.id, n.habitatId])).toEqual([
      ['born', 11, 1],
      ['grownUp', 21, 2],
    ]);
    expect(events.filter((e) => !isAwayNews(e)).map((e) => e.type)).toEqual(['pairingFailed']);
  });
});

describe('waitingCoins', () => {
  it('lists the main building and the connected shops, not the ones off the path', () => {
    const shop = (id: number, x: number, y: number) => ({ id, kind: 'shop' as const, x, y, defId: 'feedingStation', lastCollectedAt: NOW - 5 * HOUR_MS });
    const state = zoo([testPath(10, 7, 13), shop(20, 8, 13), shop(21, 1, 1), testHabitat(1, pair(11), { x: 5, y: 12 })], {
      mainBuilding: { lastCollectedAt: NOW, since: NOW, settledAt: NOW, banked: 12.5 },
    });
    expect(waitingCoins(state, NOW).map((p) => p.target)).toEqual(['main', 20]);
    expect(waitingCoins(state, NOW)[0]?.coins).toBe(12);
    expect(waitingCoins(zoo([]), NOW)).toEqual([]);
  });
});

describe('awayTip', () => {
  const stock = (n: number) => ({ stock: { grass: n, meat: n, grain: n, fish: n, fruit: n, water: n } });

  it('names the care most habitats wait for, and whether it pays double today', () => {
    const groomed = { ...filled(48), feed: { lastFilledAt: NOW }, water: { lastFilledAt: NOW } };
    const state = zoo([testHabitat(1, pair(11), { meters: filled(48) }), testHabitat(2, pair(21), { meters: groomed })], stock(500));
    expect(awayTip(state, NOW)).toEqual({ kind: 'care', care: 'groom', count: 2, double: true });
  });

  it('does not promise double XP for a second care of the day', () => {
    const at = NOW + 12 * HOUR_MS;
    expect(awayTip(zoo([testHabitat(1, pair(11), { meters: filled(0) })], stock(500)), at)).toMatchObject({ kind: 'care', double: false });
  });

  it('sends the player for stock when only that is missing, and says nothing when all is well', () => {
    const cuddled = { ...filled(48), groom: { lastFilledAt: NOW }, cuddle: { lastFilledAt: NOW } };
    expect(awayTip(zoo([testHabitat(1, pair(11), { meters: cuddled })], stock(0)), NOW)).toEqual({ kind: 'stock' });
    expect(awayTip(zoo([testHabitat(1, pair(11), { meters: filled(0) })]), NOW)).toBeNull();
  });
});

describe('lastSeenText', () => {
  it('counts hours, then days', () => {
    expect(lastSeenText(1.9 * HOUR_MS)).toBe('Utoljára 1 órája jártál itt.');
    expect(lastSeenText(47 * HOUR_MS)).toBe('Utoljára 47 órája jártál itt.');
    expect(lastSeenText(50 * HOUR_MS)).toBe('Utoljára 2 napja jártál itt.');
  });
});

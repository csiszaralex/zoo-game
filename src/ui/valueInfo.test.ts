import { describe, expect, it } from 'vitest';
import { CARE_BONUS_FACTOR, HOUR_MS, MINUTE_MS, getShop, getSpecies } from '../data';
import { createNewGame, type DecorObj, type GameState, type PlacedObject } from '../game';
import { testPath } from '../game/testAnimal';
import { durationText } from './animalInfo';
import { animalDetails, animalFigures, buildInfo, habitatAttractivenessLine, parkSummary, stockCapacityLine } from './valueInfo';

const T0 = 1_000_000;

describe('buildInfo', () => {
  it('a decoration and a habitat show their attractiveness', () => {
    expect(buildInfo('decor', 'fountain')).toBe('Szökőkút, sokan megállnak mellette. Vonzerő +20.');
    expect(buildInfo('habitat', 'savanna')).toMatch(/ Vonzerő \+10\. Itt vannak otthon \(\+25% vonzerő\): zebrák, .*oroszlánok\.$/);
  });

  it('a path type shows its effect', () => {
    expect(buildInfo('path', 'fancy')).toContain('+3%');
    expect(buildInfo('path', 'fancy')).toContain('fele annyi szemét');
    expect(buildInfo('path', 'fancy')).toMatch(/Hatás: szomszédoknak \+3% vonzerő, fele annyi szemét\.$/);
    expect(buildInfo('path', 'gravel')).toMatch(/Hatás: fele annyi szemét\.$/);
    expect(buildInfo('path', 'dirt')).toMatch(/Beköti az épületeket a bejárathoz, más hatása nincs\.$/);
  });

  it('a bin shows what it holds and how far it reaches', () => {
    expect(buildInfo('decor', 'bin')).toMatch(/ 20 darabot fogad, 3 mezőre hat\.$/);
  });

  it('a storage building shows the room it adds', () => {
    expect(buildInfo('storage', 'waterTower')).toBe('Több vizet tárolhatsz. +300 víz.');
    expect(buildInfo('storage', 'foodStore')).toBe('Minden ételből többet tárolhatsz. +150 minden ételből.');
  });

  it('a shop shows what it earns', () => {
    expect(buildInfo('shop', 'restaurant')).toMatch(new RegExp(`\\+${getShop('restaurant').earn} érme 2 ó 0 p alatt$`));
  });
});

describe('animalFigures', () => {
  it('shows attractiveness, feeding and watering', () => {
    const tiger = getSpecies('tiger');
    const [attractiveness, feed] = animalFigures(tiger);
    expect(attractiveness).toMatchObject({ icon: 'heart', label: 'Vonzerő' });
    expect(attractiveness!.value).toMatch(/^\+[\d,]+$/);
    expect(feed).toMatchObject({ icon: 'meat', value: '7 óra', label: '4 hús' });
    expect(animalFigures(getSpecies('camel'))[2]).toMatchObject({ icon: 'water', value: '8 óra', label: `${getSpecies('camel').waterUnits} víz` });
    expect(animalFigures(getSpecies('zebra'))[1]!.value).toBe('90 perc');
  });
});

describe('animalDetails', () => {

  it('shows the head count and the XP each care pays an animal', () => {
    const zebra = getSpecies('zebra');
    expect(animalDetails(zebra).startsWith(`Egy kifutóba legfeljebb ${zebra.maxAdults}. `)).toBe(true);
    expect(animalDetails(zebra)).toContain(
      `XP állatonként: etetés ${zebra.xp.feed}, itatás ${zebra.xp.water}, ápolás ${zebra.xp.groom}, simogatás ${zebra.xp.cuddle}.`,
    );
  });

  it('shows how much more a cub brings, and a colour variant where the species has one', () => {
    expect(animalDetails(getSpecies('goat'))).toMatch(/\. Kölyökként ×1,5\. Kedvenc berendezése: mászóka\.$/);
    expect(animalDetails(getSpecies('tiger'))).toMatch(/\. Kölyökként ×1,5, színváltozatként ×2\. Kedvenc berendezése: medence\.$/);
  });
});

describe('habitatAttractivenessLine', () => {
  it('splits the total into habitat, animals and path bonus', () => {
    expect(habitatAttractivenessLine({ own: 10, animals: 12, bonusPct: 0.09, rank: 1, repeat: 1, careBonus: 1, equipment: 1, landscape: 1, home: 1, total: 22 * 1.09 })).toBe(
      'Vonzerő 24 (kifutó 10, állatok 12, útbónusz +9%)',
    );
  });

  it('names a repeated species habitat and its factor', () => {
    expect(habitatAttractivenessLine({ own: 10, animals: 12, bonusPct: 0, rank: 3, repeat: 0.64, careBonus: 1, equipment: 1, landscape: 1, home: 1, total: 22 * 0.64 })).toBe(
      'Vonzerő 14 (kifutó 10, állatok 12, útbónusz +0%, 3. kifutó ebből a fajból: ×0,64)',
    );
  });

  it('names the care bonus and the time left while it runs, inside the parenthesis', () => {
    const left = 3 * HOUR_MS + 20 * MINUTE_MS;
    const line = habitatAttractivenessLine({ own: 10, animals: 12, bonusPct: 0, rank: 1, repeat: 1, careBonus: CARE_BONUS_FACTOR, equipment: 1, landscape: 1, home: 1, total: 22 * CARE_BONUS_FACTOR }, left);
    expect(line).toContain('gondozási bónusz ×1,2');
    expect(line).toContain(durationText(left));
    expect(line.endsWith(')')).toBe(true);
  });

  it('says nothing of the care bonus without one', () => {
    const line = habitatAttractivenessLine({ own: 10, animals: 12, bonusPct: 0, rank: 1, repeat: 1, careBonus: 1, equipment: 1, landscape: 1, home: 1, total: 22 }, 0);
    expect(line).not.toContain('gondozási');
  });

  it('names the factor of the equipment', () => {
    const line = habitatAttractivenessLine({ own: 10, animals: 12, bonusPct: 0, rank: 1, repeat: 1, careBonus: 1, equipment: 1.2, landscape: 1, home: 1, total: 22 * 1.2 });
    expect(line).toBe('Vonzerő 26 (kifutó 10, állatok 12, útbónusz +0%, berendezés ×1,2)');
  });

  it('names the factor of living at home', () => {
    const line = habitatAttractivenessLine({ own: 10, animals: 12, bonusPct: 0, rank: 1, repeat: 1, careBonus: 1, equipment: 1, landscape: 1, home: 1.25, total: 22 * 1.25 });
    expect(line).toBe('Vonzerő 28 (kifutó 10, állatok 12, útbónusz +0%, a saját élőhelyükön ×1,25)');
  });

  it('names the factor of the landscape beside it', () => {
    const line = habitatAttractivenessLine({ own: 10, animals: 12, bonusPct: 0, rank: 1, repeat: 1, careBonus: 1, equipment: 1, landscape: 1.1, home: 1, total: 22 * 1.1 });
    expect(line).toBe('Vonzerő 24 (kifutó 10, állatok 12, útbónusz +0%, a táj mellett ×1,1)');
  });
});

describe('parkSummary', () => {
  it('shows attractiveness, visitors and the trash penalty', () => {
    const decor = (id: number, defId: string, x: number, y: number): DecorObj => ({ id, kind: 'decor', x, y, defId, fill: 0 });
    const objects: PlacedObject[] = [
      ...[7, 6, 5, 4].map((x, i) => ({ ...testPath(10 + i, x, 13), trash: 3 })),
      decor(20, 'snowyPine', 6, 14),
      decor(21, 'treeGroup', 4, 11),
    ];
    const state: GameState = { ...createNewGame(T0, 'p1', 1), objects };
    expect(parkSummary(state, T0)).toBe('Vonzerő 40, 35 látogató/óra, szemét −12%');
  });
});

describe('stockCapacityLine', () => {
  it('shows the stock against the base room and the storage buildings', () => {
    const tower: PlacedObject = { id: 1, kind: 'storage', x: 0, y: 0, defId: 'waterTower' };
    const state: GameState = { ...createNewGame(T0, 'p1', 1), objects: [tower], stock: { ...createNewGame(T0, 'p1', 1).stock, water: 120 } };
    expect(stockCapacityLine(state, 'water')).toBe('120 / 700 (alap 400, tárolók +300)');
  });
});

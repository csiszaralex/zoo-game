import { describe, expect, it } from 'vitest';
import { createNewGame, type Animal, type GameState, type HabitatObj } from '../game';
import { testAnimal, testHabitat } from '../game/testAnimal';
import { ALL_GENES, BREEDING, SPECIES_WITH_MODEL, type GeneDef } from '../data';
import { hu } from '../i18n/hu';
import { ageText, animalHome, centreJobOf, durationText, geneLines, leavesNoPair, lifeStory, moveTargets, pairCandidates, speciesOffer } from './animalInfo';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe('ageText', () => {
  const grown = testAnimal(1, 'zebra', 'f');

  it('says "ma érkezett" under an hour, hours under a day, whole days after', () => {
    expect(ageText(grown, 59 * MIN)).toBe('ma érkezett');
    expect(ageText(grown, HOUR)).toBe('1 órás');
    expect(ageText(grown, DAY - MIN)).toBe('23 órás');
    expect(ageText(grown, DAY)).toBe('1 napos');
    expect(ageText(grown, 3.5 * DAY)).toBe('3 napos');
  });

  it('calls a cub a cub', () => {
    expect(ageText({ ...grown, adultAt: DAY }, 5 * HOUR)).toBe('Kölyök · 5 órás');
  });
});

describe('lifeStory', () => {
  const mother = testAnimal(1, 'fox', 'f');
  const cub = (id: number, bornAt: number, name: string): Animal => ({ ...testAnimal(id, 'fox', 'f'), name, bornAt, motherId: 1, fatherId: 2, genes: { silverFox: 2 } });
  const state: GameState = { ...createNewGame(0, 'p1', 1), objects: [testHabitat(9, [mother, cub(5, 2 * DAY, 'Málna')])], studbook: [cub(4, DAY, 'Rozi')] };

  it('tells the arrival and the first cub, a sold one included', () => {
    expect(lifeStory(state, mother)).toEqual([
      { at: 0, text: 'Megérkezett az állatkertbe.' },
      { at: DAY, text: 'Megszületett az első kölyke, Rozi.' },
    ]);
  });

  it('tells the birth and the colour variant', () => {
    expect(lifeStory(state, cub(5, 2 * DAY, 'Málna'))).toEqual([
      { at: 2 * DAY, text: 'Itt született.' },
      { at: null, text: 'Ritka színváltozat: ezüstróka.' },
    ]);
  });
});

describe('speciesOffer', () => {
  it('puts the open species at home there first and the locked ones apart', () => {
    const { open, later } = speciesOffer(SPECIES_WITH_MODEL, 'forest', 6);
    expect(open.map((s) => s.id)).toEqual(['raccoon', 'deer', 'zebra', 'donkey', 'alpaca', 'goat']);
    expect(later).toHaveLength(SPECIES_WITH_MODEL.length - open.length);
    expect(later.every((s) => s.unlockLevel > 6)).toBe(true);
  });
});

describe('durationText', () => {
  it('gives minutes under an hour and hours with minutes above, rounding up', () => {
    expect(durationText(59 * MIN)).toBe('59 p');
    expect(durationText(61 * MIN)).toBe('1 ó 1 p');
    expect(durationText(30_000)).toBe('1 p');
  });
});

describe('pairCandidates', () => {
  // Sold parents 50 and 51; 1 (m) and 2 (f) are their children, 3 (m) a stranger, 4 (m) a cub, 5 (m) resting.
  const child = (id: number, sex: 'm' | 'f') => ({ ...testAnimal(id, 'zebra', sex), bornAt: 10, motherId: 51, fatherId: 50 });
  const state: GameState = {
    ...createNewGame(0, 'p1', 1),
    coins: 100_000,
    objects: [
      testHabitat(1, [
        child(1, 'm'),
        child(2, 'f'),
        testAnimal(3, 'zebra', 'm'),
        { ...testAnimal(4, 'zebra', 'm'), adultAt: DAY },
        { ...testAnimal(5, 'zebra', 'm'), restUntil: DAY },
      ]),
    ],
    studbook: [testAnimal(50, 'zebra', 'm'), testAnimal(51, 'zebra', 'f')],
  };

  it('lists the adult partners of the other sex a pairing could start with, with chance and family tie', () => {
    const candidates = pairCandidates(state, 1, 2, HOUR);
    expect(candidates.map((c) => [c.animal.id, c.relation])).toEqual([
      [1, 'siblings'],
      [3, null],
    ]);
    expect(candidates[1]!.chance).toBeCloseTo(BREEDING.pairChance[0]);
    expect(candidates[0]!.chance).toBeCloseTo(BREEDING.pairChance[0] / 2);
    expect(candidates.map((c) => c.error)).toEqual([null, null]);
  });

  it('keeps partners listed with the reason when only the fee or a full habitat stands in the way', () => {
    const poor = pairCandidates({ ...state, coins: 10 }, 1, 2, HOUR);
    expect(poor.map((c) => [c.animal.id, c.error])).toEqual([
      [1, 'notEnoughCoins'],
      [3, 'notEnoughCoins'],
    ]);
  });
});

const habitat = (id: number, animals: HabitatObj['animals']): HabitatObj => testHabitat(id, animals);

describe('leavesNoPair', () => {
  it('is true only when the animal is the last of its sex in a pair', () => {
    const pair = habitat(1, [testAnimal(1, 'zebra', 'm'), testAnimal(2, 'zebra', 'f')]);
    expect(leavesNoPair(pair, 1)).toBe(true);
    const twoMales = habitat(1, [testAnimal(1, 'zebra', 'm'), testAnimal(3, 'zebra', 'm'), testAnimal(2, 'zebra', 'f')]);
    expect(leavesNoPair(twoMales, 1)).toBe(false);
    const females = habitat(1, [testAnimal(2, 'zebra', 'f'), testAnimal(4, 'zebra', 'f')]);
    expect(leavesNoPair(females, 2)).toBe(false);
  });
});

describe('moveTargets', () => {
  it('lists only empty or same-species habitats that are not full and not the source', () => {
    const state: GameState = {
      ...createNewGame(0, 'p1', 1),
      objects: [
        habitat(1, [testAnimal(11, 'zebra', 'f')]),
        habitat(2, []),
        habitat(3, [testAnimal(31, 'zebra', 'm')]),
        habitat(4, [testAnimal(41, 'lion', 'f')]),
        habitat(5, Array.from({ length: 6 }, (_, i) => testAnimal(51 + i, 'zebra', 'f'))),
      ],
    };
    expect(moveTargets(state, 1, 11).map((h) => h.id)).toEqual([2, 3]);
  });
});

describe('animalHome', () => {
  it('finds the habitat the animal lives in, or nothing once it is gone', () => {
    const state: GameState = {
      ...createNewGame(0, 'p1', 1),
      objects: [habitat(1, [testAnimal(11, 'zebra', 'f')]), habitat(2, [testAnimal(21, 'zebra', 'm')])],
    };
    expect(animalHome(state, 21)?.id).toBe(2);
    expect(animalHome(state, 99)).toBeUndefined();
  });
});

describe('geneLines', () => {
  const recessive: GeneDef = { id: 'gold', speciesId: 'zebra', dominant: false, carrierChance: 0, priority: 0, textureReady: true };
  const dominant: GeneDef = { ...recessive, id: 'black', dominant: true, priority: 1 };
  const withGenes = (genes: Animal['genes']) => ({ ...testAnimal(1, 'zebra', 'f'), genes });

  it('shows a recessive variant with two copies, a carrier with one, clear with none; a dominant one with one copy', () => {
    expect(geneLines(withGenes({ gold: 0 }), [recessive])).toEqual([{ gene: recessive, status: 'clear' }]);
    expect(geneLines(withGenes({ gold: 1 }), [recessive])).toEqual([{ gene: recessive, status: 'carrier' }]);
    expect(geneLines(withGenes({ gold: 2 }), [recessive])).toEqual([{ gene: recessive, status: 'shows' }]);
    expect(geneLines(withGenes({ black: 1 }), [dominant])).toEqual([{ gene: dominant, status: 'shows' }]);
  });

  it('every colour gene has a Hungarian name', () => {
    for (const g of ALL_GENES) expect(hu, g.id).toHaveProperty(`gene.${g.id}`);
  });
});

describe('centreJobOf', () => {
  it('finds the animal’s job of the asked kind only, so a nursery stay is not read as a gene test', () => {
    const job = { habitatId: 1, animalId: 3, endsAt: 99 };
    const state: GameState = {
      ...createNewGame(0, 'p1', 1),
      objects: [{ id: 50, kind: 'centre', x: 0, y: 0, defId: 'breedingCentre', slots: [{ kind: 'nursery', job }, { kind: 'geneTest', job: null }] }],
    };
    expect(centreJobOf(state, 3, 'nursery')).toEqual(job);
    expect(centreJobOf(state, 3, 'geneTest')).toBeNull();
    expect(centreJobOf(state, 4, 'nursery')).toBeNull();
  });
});

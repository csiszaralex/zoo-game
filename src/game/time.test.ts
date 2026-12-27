import { describe, expect, it } from 'vitest';
import { BREEDING, TRASH_VISITORS_PER_PIECE, getSpecies, namesFor } from '../data';
import { createNewGame } from './newGame';
import { SOLD_CUB, testAnimal, testHabitat, testPath } from './testAnimal';
import { applyCommand } from './commands';
import { pendingMainBuilding } from './economy';
import { advanceTime, freeSlots, kinshipFactor, pairSince } from './time';
import type { Animal, CentreObj, DecorObj, GameState, HabitatObj, PathObj } from './types';

const T0 = 1_000_000_000;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const adult = (id: number, sex: 'm' | 'f', speciesId = 'zebra'): Animal => ({ ...testAnimal(id, speciesId, sex), bornAt: T0, adultAt: T0 });
const zoo = (h: HabitatObj, seed = 1): GameState => ({ ...createNewGame(T0, 'p1', seed), firstSteps: null, objects: [h], nextId: 100 });
const habitatOf = (s: GameState) => s.objects[0] as HabitatObj;
const run = (s: GameState, now: number) => advanceTime(s, now);

describe('scheduling', () => {
  it('a pair gets a spontaneous birth after now; a lone male and the rarest species do not', () => {
    const pair = habitatOf(run(zoo(testHabitat(1, [adult(1, 'm'), adult(2, 'f')])), T0).state);
    expect(pair.birthAt).toBeGreaterThan(T0);
    expect(habitatOf(run(zoo(testHabitat(1, [adult(1, 'm')])), T0).state).birthAt).toBeNull();
    expect(getSpecies('cheetah').rarity).toBe(4);
    const cheetahs = testHabitat(1, [adult(1, 'm', 'cheetah'), adult(2, 'f', 'cheetah')]);
    expect(habitatOf(run(zoo(cheetahs), T0).state).birthAt).toBeNull();
  });

  it('a pair with a cub becomes eligible once the cub is adult, without any command in between', () => {
    const cub = { ...adult(2, 'f'), adultAt: T0 + 5 * HOUR };
    const h = habitatOf(run(zoo(testHabitat(1, [adult(1, 'm'), cub])), T0).state);
    expect(pairSince(h)).toBe(T0 + 5 * HOUR);
    expect(h.birthAt).toBeGreaterThan(T0 + 5 * HOUR);
  });

  it('a running pairing holds a place and its animals do not count for a spontaneous pair', () => {
    const h = testHabitat(1, [adult(1, 'm'), adult(2, 'f')], { pairing: { maleId: 1, femaleId: 2, endsAt: T0 + HOUR } });
    expect(freeSlots(h, getSpecies('zebra'))).toBe(getSpecies('zebra').maxAdults - 3);
    expect(pairSince(h)).toBeNull();
  });
});

describe('head count', () => {
  it('a pair of a 3-head species can breed', () => {
    const tigers = testHabitat(1, [adult(1, 'm', 'tiger'), adult(2, 'f', 'tiger')]);
    expect(getSpecies('tiger').maxAdults).toBe(3);
    expect(freeSlots(tigers, getSpecies('tiger'))).toBe(1);
    expect(habitatOf(run(zoo(tigers), T0).state).birthAt).toBeGreaterThan(T0);
  });

  it('a paid pairing of a 3-head species starts and its cub takes the last place', () => {
    const tigers = (rng: number): GameState => ({ ...zoo(testHabitat(1, [adult(1, 'm', 'tiger'), adult(2, 'f', 'tiger')])), coins: 1_000_000, rng });
    const started = (rng: number) => {
      const r = applyCommand(tigers(rng), { type: 'startPairing', habitatId: 1, maleId: 1, femaleId: 2 }, T0);
      if (!r.ok) throw new Error(r.error);
      return r.state;
    };
    // The pairing succeeds by chance (pairChance): some seed gives a cub, and every cub fills the third place.
    const ends = [1, 2, 3, 4, 5, 6, 7, 8].map((rng) => run(started(rng), T0 + Math.max(...BREEDING.pairMs) + 1));
    const born = ends.filter((r) => r.events.some((e) => e.type === 'born'));
    expect(born.length).toBeGreaterThan(0);
    for (const r of born) {
      expect(habitatOf(r.state).animals).toHaveLength(3);
      expect(freeSlots(habitatOf(r.state), getSpecies('tiger'))).toBe(0);
    }
  });

  it('a habitat over the head count keeps its animals and takes no more', () => {
    const zebras = Array.from({ length: 7 }, (_, i) => adult(i + 1, i % 2 ? 'm' : 'f'));
    const crowded = zoo(testHabitat(1, zebras));
    expect(freeSlots(habitatOf(crowded), getSpecies('zebra'))).toBeLessThan(0);
    const after = run(crowded, T0).state;
    expect(habitatOf(after).animals).toHaveLength(7);
    expect(habitatOf(after).birthAt).toBeNull();
    const buy = applyCommand({ ...after, coins: 1_000_000 }, { type: 'buyAnimal', habitatId: 1, speciesId: 'zebra', sex: 'f' }, T0);
    expect(buy).toEqual({ ok: false, error: 'habitatFull' });
  });
});

describe('spontaneous birth', () => {
  it('a due birth brings exactly one cub born at birthAt, with XP, a born event and the next birth after it', () => {
    const s = zoo(testHabitat(1, [adult(1, 'm'), adult(2, 'f')], { birthAt: T0 + HOUR }));
    const r = run(s, T0 + HOUR);
    const h = habitatOf(r.state);
    expect(h.animals).toHaveLength(3);
    const cub = h.animals[2]!;
    expect(cub).toMatchObject({ id: 100, bornAt: T0 + HOUR, motherId: 2, fatherId: 1, restUntil: 0 });
    expect(cub.adultAt).toBe(T0 + HOUR + BREEDING.growMs[0]);
    expect(namesFor('zebra', cub.sex)).toContain(cub.name);
    expect(r.state.nextId).toBe(101);
    const xp = getSpecies('zebra').xp.feed * BREEDING.birthXpRate;
    expect(r.events[0]).toEqual({ type: 'born', habitatId: 1, animalId: 100, speciesId: 'zebra', name: cub.name, xp });
    expect(r.state.level > s.level || r.state.xp > s.xp).toBe(true);
    expect(h.birthAt).toBeGreaterThan(T0 + HOUR);
  });

  it('three closed days give the same zoo as hourly visits, and a second call at the same time changes nothing', () => {
    const start = run(zoo(testHabitat(1, [adult(1, 'm'), adult(2, 'f')]), 3), T0).state;
    const once = run(start, T0 + 3 * DAY).state;
    let hourly = start;
    for (let t = T0 + HOUR; t <= T0 + 3 * DAY; t += HOUR) hourly = run(hourly, t).state;
    expect(habitatOf(once).animals.length).toBeGreaterThan(2);
    expect(once).toEqual(hourly);
    expect(run(once, T0 + 3 * DAY).state).toBe(once);
  });

  it('a full habitat gives no further birth and schedules none until there is room', () => {
    const five = [adult(1, 'm'), adult(2, 'f'), adult(3, 'f'), adult(4, 'f'), adult(5, 'f')];
    const r = run(zoo(testHabitat(1, five, { birthAt: T0 + HOUR })), T0 + HOUR);
    expect(habitatOf(r.state).animals).toHaveLength(6);
    expect(habitatOf(r.state).birthAt).toBeNull();
    expect(habitatOf(run(r.state, T0 + 30 * DAY).state).animals).toHaveLength(6);
  });
});

describe('kinship and births', () => {
  // Full siblings 1 and 2: both children of 50 and 51, who were sold.
  const sib = (id: number, sex: 'm' | 'f'): Animal => ({ ...adult(id, sex), motherId: 51, fatherId: 50 });
  const withSiblings = (seed: number): GameState => ({
    ...zoo(testHabitat(1, [sib(1, 'm'), sib(2, 'f')], { birthAt: T0 + HOUR }), seed),
    studbook: [{ ...testAnimal(50, 'zebra', 'm'), bornAt: 0 }, { ...testAnimal(51, 'zebra', 'f'), bornAt: 0 }],
  });

  it('siblings breed at half the chance', () => {
    expect(kinshipFactor(withSiblings(1), 1, 2)).toBeCloseTo(0.5);
    let births = 0;
    for (let seed = 1; seed <= 200; seed++) births += habitatOf(run(withSiblings(seed), T0 + HOUR).state).animals.length - 2;
    expect(births / 200).toBeGreaterThan(0.35);
    expect(births / 200).toBeLessThan(0.65);
  });
});

describe('pairing end', () => {
  /** rng states whose first draw is 0.956 (above every pairChance) and 0.012 (below every one), from mulberry32. */
  const FAIL_RNG = 36;
  const SUCCESS_RNG = 7;
  const paired = (rng: number): GameState => ({
    ...zoo(testHabitat(1, [adult(1, 'm'), adult(2, 'f')], { pairing: { maleId: 1, femaleId: 2, endsAt: T0 + HOUR } })),
    studbook: [SOLD_CUB],
    rng,
  });

  it('a successful pairing gives a cub of the two chosen parents at its end', () => {
    const r = run(paired(SUCCESS_RNG), T0 + HOUR);
    const h = habitatOf(r.state);
    expect(h.pairing).toBeNull();
    expect(h.animals[2]).toMatchObject({ bornAt: T0 + HOUR, motherId: 2, fatherId: 1 });
    expect(r.events[0]).toMatchObject({ type: 'born', habitatId: 1 });
  });

  it('a failed pairing gives no cub, rests both animals and reports it', () => {
    const r = run(paired(FAIL_RNG), T0 + HOUR);
    const h = habitatOf(r.state);
    expect(h.pairing).toBeNull();
    expect(h.animals).toHaveLength(2);
    for (const a of h.animals) expect(a.restUntil).toBe(T0 + HOUR + BREEDING.restMs);
    expect(r.events).toContainEqual({ type: 'pairingFailed', habitatId: 1 });
  });

  it('the first cub of a zoo is sure: the draw that fails any other pairing gives it', () => {
    const r = run({ ...paired(FAIL_RNG), studbook: [] }, T0 + HOUR);
    expect(habitatOf(r.state).animals).toHaveLength(3);
    expect(r.events[0]).toMatchObject({ type: 'born' });
  });

  it('nothing happens before the pairing ends', () => {
    const s = paired(SUCCESS_RNG);
    expect(run(s, T0 + HOUR - 1).state).toBe(s);
  });
});

describe('centre jobs', () => {
  const centre = (jobs: CentreObj['slots']): CentreObj => ({ id: 50, kind: 'centre', x: 10, y: 10, defId: 'breedingCentre', slots: jobs });

  it('a closed game runs a birth, a pairing end, a nursery end and a gene test end once each, in time order', () => {
    const cub = { ...adult(5, 'f'), adultAt: T0 + 3 * HOUR };
    const s: GameState = {
      ...zoo(testHabitat(1, [adult(1, 'm'), adult(2, 'f')], { birthAt: T0 + 2 * HOUR }), 1),
      objects: [
        testHabitat(1, [adult(1, 'm'), adult(2, 'f')], { birthAt: T0 + 2 * HOUR }),
        testHabitat(2, [adult(3, 'm'), adult(4, 'f'), cub], { pairing: { maleId: 3, femaleId: 4, endsAt: T0 + 4 * HOUR } }),
        centre([
          { kind: 'nursery', job: { habitatId: 2, animalId: 5, endsAt: T0 + 3 * HOUR } },
          { kind: 'geneTest', job: { habitatId: 1, animalId: 1, endsAt: T0 + HOUR } },
        ]),
      ],
      rng: 7,
    };
    const r = run(s, T0 + 10 * HOUR);
    const kinds = r.events.filter((e) => e.type !== 'levelUp').map((e) => e.type);
    // 1 h gene test, 2 h spontaneous birth, 3 h nursery end, 4 h pairing end (a cub or a failure, by the draw).
    expect(kinds.slice(0, 3)).toEqual(['geneTested', 'born', 'grownUp']);
    expect(['born', 'pairingFailed']).toContain(kinds[3]);
    const after = r.state.objects.find((o) => o.kind === 'centre') as CentreObj;
    expect(after.slots.map((x) => x.job)).toEqual([null, null]);
    const tested = (r.state.objects[0] as HabitatObj).animals.find((a) => a.id === 1)!;
    expect(tested.geneTested).toBe(true);
    expect(run(r.state, T0 + 10 * HOUR).state).toBe(r.state);
  });
});

describe('trash over time', () => {
  // A row of path tiles from the entrance and four different decorations touching it: 100 visitors an hour.
  const littered = (): GameState => ({
    ...createNewGame(T0, 'p1', 3),
    objects: [
      ...[7, 6, 5, 4, 3].map((x, i) => testPath(10 + i, x, 13)),
      ...([['fountain', 6, 14], ['hedgeGate', 5, 14], ['statue', 3, 11], ['treeGroup', 8, 12]] as const).map(([defId, x, y], i): DecorObj => ({ id: 20 + i, kind: 'decor', x, y, defId, fill: 0 })),
    ],
    nextId: 100,
  });

  it('schedules the first piece one interval after now', () => {
    expect(run(littered(), T0).state.trashAt).toBe(T0 + (HOUR * TRASH_VISITORS_PER_PIECE) / 100);
    expect(run({ ...littered(), objects: [] }, T0).state.trashAt).toBeNull();
  });

  it('a long absence ends and stops at saturation', () => {
    // Each piece on the ground stretches the next interval (TRASH_SLOWDOWN): at 100 visitors an hour the row's 15
    // places fill within a year.
    const s = run(run(littered(), T0).state, T0 + 365 * DAY).state;
    const paths = s.objects.filter((o): o is PathObj => o.kind === 'path');
    expect(paths.every((p) => p.trash === 3)).toBe(true);
    expect(s.trashAt).toBeNull();
  });

  it('admissions are paid at the visitors each stretch had, not at the trash of the moment of collecting', () => {
    // A piece half way through the hour: the first half is paid clean, the second at its 1% penalty.
    const start = { ...run(littered(), T0).state, trashAt: T0 + HOUR / 2 };
    const later = run(start, T0 + HOUR).state;
    const pieces = later.objects.reduce((sum, o) => sum + (o.kind === 'path' ? o.trash : 0), 0);
    expect(pieces).toBe(1);
    const pending = pendingMainBuilding(later, T0 + HOUR);
    // More than the whole hour at the final penalty, less than the whole hour clean (100 visitors, 5 coins each).
    expect(pending).toBeGreaterThan(Math.floor(100 * (1 - pieces / 100) * 5));
    expect(pending).toBeLessThan(500);
  });

  it('the same now gives the same state', () => {
    const once = run(run(littered(), T0).state, T0 + 5 * HOUR).state;
    expect(run(once, T0 + 5 * HOUR).state).toBe(once);
  });
});

import { describe, expect, it } from 'vitest';
import { GOAL_COINS, HOUR_MS, NOW_GOALS_PER_DAY, OPENING_GOALS, OWN_GOAL_PREMIUM, WEEK_GOAL_PREMIUM } from '../data';
import { applyCommand, type Command, type GameEvent } from './commands';
import { goalDone, newGoals, openingGoal, ownGoalChoices, trackGoals } from './goals';
import { createNewGame } from './newGame';
import { SOLD_CUB, testAnimal, testHabitat, testPath } from './testAnimal';
import type { GameState, Goals } from './types';

const DAY = 24 * HOUR_MS;
/** A Monday, 08:00 UTC. */
const T0 = Date.UTC(2026, 0, 5, 8);

const pair = (id: number, speciesId: string) => testHabitat(id, [testAnimal(id + 1, speciesId, 'm'), testAnimal(id + 2, speciesId, 'f')]);

/** A running zoo with a zebra pair and an alpaca pair, past its first steps and opening goals unless `goals` says otherwise. */
function zoo(goals: Partial<Goals> = {}, over: Partial<GameState> = {}): GameState {
  return {
    ...createNewGame(T0, 'p1', 1), firstSteps: null, objects: [pair(1, 'zebra'), pair(10, 'alpaca')], nextId: 100, level: 5,
    goals: { ...newGoals(false), ...goals }, ...over,
  };
}
const bonus: GameEvent = { type: 'careBonus', habitatId: 1, until: 0 };
const collected: GameEvent = { type: 'collected', target: 20, coins: 5 };
const cub = (speciesId: string, animalId = 50): GameEvent => ({ type: 'born', habitatId: 1, animalId, speciesId, name: 'Teszt', xp: 1 });
const run = (s: GameState, cmd: Command) => {
  const r = applyCommand(s, cmd, T0);
  if (!r.ok) throw new Error(r.error);
  return r.state;
};

describe('opening goals', () => {
  it('a new game gets all of them, and no other goal beside them', () => {
    const s = trackGoals(createNewGame(T0, 'p1', 1), [], T0).state;
    expect(s.goals.opening).toEqual([...OPENING_GOALS]);
    expect([s.goals.now, s.goals.week]).toEqual([null, null]);
  });

  it('each pays once, in any order, also those that are not on show', () => {
    const s = zoo({ opening: [...OPENING_GOALS] }, { objects: [pair(1, 'zebra')] });
    const r = trackGoals(s, [bonus, collected], T0);
    expect(r.state.coins).toBe(s.coins + 2 * GOAL_COINS);
    expect(r.state.goals.opening).toEqual(['species', 'clean', 'decor', 'cub']);
    expect(trackGoals(r.state, [bonus, collected], T0).state.coins).toBe(r.state.coins);
  });

  it('admissions are not a shop, and a bin is no decoration', () => {
    const s = zoo({ opening: ['shop', 'decor'] }, { objects: [{ id: 5, kind: 'decor', x: 0, y: 0, defId: 'bin', fill: 0 }] });
    expect(trackGoals(s, [{ type: 'collected', target: 'main', coins: 9 }], T0).state.goals.opening).toEqual(['shop', 'decor']);
  });

  it('the cub goal wants a second species', () => {
    expect(trackGoals(zoo({ opening: ['cub'] }), [cub('zebra')], T0).state.goals.opening).toEqual(['cub']);
    expect(trackGoals(zoo({ opening: ['cub'] }, { studbook: [SOLD_CUB] }), [cub('alpaca')], T0).state.goals.opening).toEqual([]);
  });

  it('swapping puts the shown one at the end', () => {
    expect(run(zoo({ opening: ['species', 'bonus', 'clean'] }), { type: 'swapGoal', goal: 'now' }).goals.opening).toEqual(['bonus', 'clean', 'species']);
  });

  it('only one that can be done now is on show, and the goals for now do not wait for the rest', () => {
    const trash = { ...testPath(7, 0, 0), trash: 1 };
    const clean = zoo({ opening: ['clean', 'decor'] });
    expect(openingGoal(clean)).toBe('decor');
    // Nothing else could take its place.
    expect(applyCommand(clean, { type: 'swapGoal', goal: 'now' }, T0)).toEqual({ ok: false, error: 'notNeeded' });
    expect(openingGoal({ ...clean, objects: [...clean.objects, trash] })).toBe('clean');
    const waiting = trackGoals(zoo({ opening: ['clean'] }), [], T0).state;
    expect([openingGoal(waiting), waiting.goals.now?.kind]).toEqual([null, 'bonus']);
    // A second species is no goal for a park without a first one.
    expect(openingGoal(zoo({ opening: ['species', 'bonus', 'cub', 'decor'] }, { objects: [] }))).toBe('decor');
  });
});

describe('the goal for now', () => {
  it('asks only for what the zoo can do', () => {
    const s = trackGoals(zoo(), [], T0).state;
    expect(s.goals.now).toEqual({ kind: 'bonus', target: 2, progress: 0 });
    // No shop here, so the next one is the cuddle.
    expect(run(s, { type: 'swapGoal', goal: 'now' }).goals.now?.kind).toBe('cuddle');
  });

  it('counts, pays once and hands over to the next kind', () => {
    let s = trackGoals(zoo(), [], T0).state;
    s = trackGoals(s, [bonus], T0).state;
    expect(s.goals.now?.progress).toBe(1);
    const r = trackGoals(s, [bonus], T0);
    expect(r.events).toEqual([{ type: 'goalDone', goal: { scope: 'now', kind: 'bonus', target: 2 }, coins: GOAL_COINS, premium: 0 }]);
    expect(r.state.coins).toBe(s.coins + GOAL_COINS);
    expect(r.state.goals.now).toMatchObject({ kind: 'cuddle', progress: 0 });
  });

  it(`pays ${NOW_GOALS_PER_DAY} a day, then rests until the next day`, () => {
    const last = { kind: 'cub', target: 1, progress: 0 } as const;
    const s = zoo({ now: last, nowDay: Math.floor(T0 / DAY), nowPaid: NOW_GOALS_PER_DAY - 1 });
    const rested = trackGoals(s, [cub('zebra')], T0).state;
    expect(goalDone(rested.goals.now!)).toBe(true);
    const again = trackGoals(rested, [cub('zebra', 51)], T0 + HOUR_MS).state;
    expect(again.coins).toBe(rested.coins);
    expect(trackGoals(rested, [], T0 + DAY).state.goals.now?.progress).toBe(0);
  });

  it('a clock set back does not bring a new day', () => {
    const s = zoo({ now: { kind: 'cub', target: 1, progress: 1 }, nowDay: Math.floor(T0 / DAY), nowPaid: NOW_GOALS_PER_DAY });
    expect(trackGoals(s, [], T0 - 5 * DAY).state.goals.now?.progress).toBe(1);
  });
});

describe('the goal for the week', () => {
  it('waits for the end of the first steps', () => {
    expect(trackGoals(zoo({}, { firstSteps: [] }), [], T0).state.goals.week).toBeNull();
    expect(trackGoals(zoo(), [], T0).state.goals.week).toEqual({ kind: 'newCub', target: 1, progress: 0 });
  });

  it('pays premium once, and the next one comes on Monday', () => {
    const s = trackGoals(zoo(), [], T0).state;
    const r = trackGoals(s, [cub('zebra')], T0);
    expect(r.state.premium).toBe(s.premium + WEEK_GOAL_PREMIUM);
    const sunday = trackGoals(r.state, [], T0 + 6 * DAY).state;
    expect(goalDone(sunday.goals.week!)).toBe(true);
    expect(trackGoals(sunday, [], T0 + 7 * DAY).state.goals.week).toMatchObject({ kind: 'bonus', progress: 0 });
  });

  it('a cub of a species that already had one is not new', () => {
    const s = trackGoals(zoo({}, { studbook: [{ ...SOLD_CUB, id: 40 }] }), [], T0).state;
    expect(trackGoals(s, [cub('zebra')], T0).state.goals.week?.progress).toBe(0);
  });
});

describe('the own goal', () => {
  it('offers what the zoo never had, a sold animal included', () => {
    const { species, variants } = ownGoalChoices(zoo({}, { studbook: [testAnimal(40, 'fox', 'm')] }));
    const ids = species.map((s) => s.id);
    expect(ids).toContain('lion');
    for (const id of ['zebra', 'alpaca', 'fox']) expect(ids).not.toContain(id);
    expect(variants.map((g) => g.id)).toContain('goldenZebra');
    expect(applyCommand(zoo(), { type: 'setOwnGoal', own: { kind: 'species', id: 'zebra' } }, T0)).toEqual({ ok: false, error: 'notFound' });
  });

  it('pays when the animal is there, and cannot be picked again', () => {
    const picked = run(zoo(), { type: 'setOwnGoal', own: { kind: 'variant', id: 'goldenZebra' } });
    const golden = { ...testAnimal(60, 'zebra', 'f'), genes: { goldenZebra: 2 as const } };
    const r = trackGoals({ ...picked, objects: [testHabitat(1, [golden])] }, [], T0);
    expect(r.state.premium).toBe(picked.premium + OWN_GOAL_PREMIUM);
    expect(r.state.goals.own).toBeNull();
    expect(ownGoalChoices(r.state).variants.map((g) => g.id)).not.toContain('goldenZebra');
  });
});

it('gives the same state back when nothing changed', () => {
  const s = trackGoals(zoo(), [], T0).state;
  expect(trackGoals(s, [], T0 + 1000).state).toBe(s);
});

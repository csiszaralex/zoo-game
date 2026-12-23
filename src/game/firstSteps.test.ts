import { describe, expect, it } from 'vitest';
import { ENTRANCE, FIRST_ANIMAL_FULLNESS, FIRST_PAIRING_MS, FIRST_STEPS, FIRST_STEPS_PREMIUM, FIRST_STEP_COINS, MINUTE_MS, getSpecies } from '../data';
import { applyCommand, type Command, type GameEvent } from './commands';
import { firstStepHabitat, nextFirstStep } from './firstSteps';
import { habitatNeeds } from './meters';
import { createNewGame } from './newGame';
import { testAnimal, testHabitat } from './testAnimal';
import { advanceTime } from './time';
import type { GameState, HabitatObj } from './types';

const T0 = 1_000_000_000;

/** A game played like the store plays it (dispatch): every command is followed by advanceTime. */
class Play {
  state: GameState = createNewGame(T0, 'p1', 1);
  events: GameEvent[] = [];
  now = T0;
  do(cmd: Command): this {
    const r = applyCommand(this.state, cmd, this.now);
    if (!r.ok) throw new Error(`${cmd.type}: ${r.error}`);
    this.state = r.state;
    this.events.push(...r.events);
    return this.wait(0);
  }
  wait(ms: number): this {
    this.now += ms;
    const r = advanceTime(this.state, this.now);
    this.state = r.state;
    this.events.push(...r.events);
    return this;
  }
  get paid(): string[] {
    return this.events.flatMap((e) => (e.type === 'firstStep' ? [e.step] : []));
  }
  get habitat(): HabitatObj {
    return this.state.objects.find((o): o is HabitatObj => o.kind === 'habitat')!;
  }
}

const SAVANNA: Command = { type: 'place', kind: 'habitat', defId: 'savanna', x: ENTRANCE.x + 1, y: ENTRANCE.y - 2 };
const buy = (h: HabitatObj, sex: 'm' | 'f'): Command => ({ type: 'buyAnimal', habitatId: h.id, speciesId: 'zebra', sex });

describe('the first steps', () => {
  it('can be played through in order with the starting coins, each paid once and the last with premium', () => {
    const p = new Play();
    const startPremium = p.state.premium;
    const expectNext = (step: string | null) => expect(nextFirstStep(p.state)).toBe(step);
    expectNext('habitat');
    p.do(SAVANNA);
    expectNext('path');
    p.do({ type: 'place', kind: 'path', defId: 'dirt', x: ENTRANCE.x, y: ENTRANCE.y - 1 });
    expectNext('pair');
    p.do(buy(p.habitat, 'm'));
    expectNext('pair');
    p.do(buy(p.habitat, 'f'));
    expectNext('stock');
    p.do({ type: 'buyStock', item: 'grass', amount: 10 }).do({ type: 'buyStock', item: 'water', amount: 10 });
    expectNext('care');
    p.wait(1).do({ type: 'care', habitatId: p.habitat.id, care: 'feed' });
    expectNext('care');
    p.do({ type: 'care', habitatId: p.habitat.id, care: 'water' });
    expectNext('collect');
    // The first care opened the level of the first shop.
    expect(p.state.level).toBe(2);
    p.wait(MINUTE_MS).do({ type: 'collect', target: 'main' });
    expectNext('shop');
    p.do({ type: 'place', kind: 'shop', defId: 'feedingStation', x: ENTRANCE.x - 1, y: ENTRANCE.y - 1 });
    expectNext('cub');
    const [male, female] = p.habitat.animals;
    p.do({ type: 'startPairing', habitatId: p.habitat.id, maleId: male!.id, femaleId: female!.id });
    expectNext('cub');
    p.wait(FIRST_PAIRING_MS);
    expect(p.habitat.animals).toHaveLength(3);
    expectNext(null);
    expect(p.paid).toEqual([...FIRST_STEPS]);
    expect(p.state.firstSteps).toBeNull();
    const rewards = p.events.filter((e) => e.type === 'firstStep');
    expect(rewards.map((e) => e.coins)).toEqual(FIRST_STEPS.map(() => FIRST_STEP_COINS));
    expect(rewards.map((e) => e.premium)).toEqual([0, 0, 0, 0, 0, 0, 0, FIRST_STEPS_PREMIUM]);
    const levelPremium = p.events.reduce((sum, e) => sum + (e.type === 'levelUp' ? e.premium : 0), 0);
    expect(p.state.premium).toBe(startPremium + levelPremium + FIRST_STEPS_PREMIUM);
  });

  it('counts a step done out of order, and does not pay a step again after a sale', () => {
    const p = new Play().do({ type: 'buyStock', item: 'grass', amount: 10 }).do({ type: 'buyStock', item: 'water', amount: 10 });
    expect(p.paid).toEqual(['stock']);
    expect(nextFirstStep(p.state)).toBe('habitat');
    p.do(SAVANNA).do({ type: 'sell', id: p.habitat.id }).do(SAVANNA);
    expect(p.paid).toEqual(['stock', 'habitat']);
  });

  it('skipping ends the list for good and pays nothing', () => {
    const p = new Play().do({ type: 'skipFirstSteps' }).do(SAVANNA);
    expect(nextFirstStep(p.state)).toBeNull();
    expect(p.paid).toEqual([]);
    expect(applyCommand(p.state, { type: 'skipFirstSteps' }, p.now)).toEqual({ ok: false, error: 'notNeeded' });
  });

  it('names the habitat that can take the next step', () => {
    const pair = [testAnimal(1, 'zebra', 'm'), testAnimal(2, 'zebra', 'f')];
    const zoo = (firstSteps: GameState['firstSteps'], ...objects: HabitatObj[]) => ({ ...createNewGame(T0, 'p1', 1), firstSteps, objects });
    const untilPair = zoo(['habitat', 'path'], testHabitat(1, [testAnimal(3, 'zebra', 'm')]), testHabitat(2));
    expect(firstStepHabitat(untilPair)?.id).toBe(1);
    const untilCub = FIRST_STEPS.filter((s) => s !== 'cub');
    expect(firstStepHabitat(zoo(untilCub, testHabitat(1), testHabitat(2, pair)))?.id).toBe(2);
    const running = testHabitat(2, pair, { pairing: { maleId: 1, femaleId: 2, endsAt: T0 + 1 } });
    expect(firstStepHabitat(zoo(untilCub, running))).toBeNull();
  });
});

describe('the first animal of a zoo', () => {
  const needs = (p: Play) => habitatNeeds(p.habitat, p.now);

  it('arrives hungry and thirsty; the second one does not change the meters', () => {
    const p = new Play().do(SAVANNA);
    p.do(buy(p.habitat, 'm'));
    const { feed, water, groom, cuddle } = needs(p);
    expect(feed).toBeCloseTo(1 - FIRST_ANIMAL_FULLNESS);
    expect(water).toBeCloseTo(1 - FIRST_ANIMAL_FULLNESS);
    expect([groom, cuddle]).toEqual([0, 0]);
    p.do(buy(p.habitat, 'f'));
    expect(needs(p).feed).toBeCloseTo(1 - FIRST_ANIMAL_FULLNESS);
  });

  it('is only the very first: after selling it the next one comes full', () => {
    const p = new Play().do(SAVANNA);
    p.do(buy(p.habitat, 'm'));
    p.do({ type: 'sellAnimal', habitatId: p.habitat.id, animalId: p.habitat.animals[0]!.id }).do(buy(p.habitat, 'm'));
    expect(needs(p).feed).toBe(0);
    expect(getSpecies('zebra').drainMs.feed).toBeGreaterThan(0);
  });
});

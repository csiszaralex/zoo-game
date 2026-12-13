import { describe, expect, it } from 'vitest';
import { CARE_BONUS_FACTOR, CARE_BONUS_MS, CARE_BONUS_THRESHOLD, HOUR_MS, TICKET_PRICE, getSpecies, type CareType } from '../data';
import { applyCommand, type Command, type GameEvent } from './commands';
import { attractivenessOf, pendingMainBuilding, visitorsPerHour } from './economy';
import { createNewGame } from './newGame';
import { testAnimal, testHabitat, testPath } from './testAnimal';
import { advanceTime } from './time';
import type { GameState, HabitatObj } from './types';

const T0 = 1_000_000;
const zebra = getSpecies('zebra');
const H = 1;

function run(state: GameState, cmd: Command, now: number): { state: GameState; events: GameEvent[] } {
  const r = applyCommand(state, cmd, now);
  if (!r.ok) throw new Error(`expected ok, got ${r.error}`);
  return r;
}
const habitat = (s: GameState, id = H): HabitatObj => s.objects.find((o) => o.id === id) as HabitatObj;
const careCuddle = (s: GameState, now: number) => run(s, { type: 'care', habitatId: H, care: 'cuddle' }, now);

/** Meters filled at `at`, with the listed ones at the given fullness instead. */
function metersAt(at: number, fullness: Partial<Record<CareType, number>> = {}): HabitatObj['meters'] {
  const meter = (c: CareType) => ({ lastFilledAt: at - (1 - (fullness[c] ?? 1)) * zebra.drainMs[c] });
  return { feed: meter('feed'), water: meter('water'), groom: meter('groom'), cuddle: meter('cuddle') };
}

/**
 * A meadow with two zebra mares (no births) at (7,11), connected through the entrance path (7,13). The path already
 * holds the most trash it takes, so no piece drops while time passes (trashSaturated). Level 90 keeps the main
 * building's accrual cap above 10 hours (mainBuildingCapMs).
 */
function zoo(over: Partial<HabitatObj> = {}): GameState {
  const meadow = testHabitat(H, [testAnimal(2, 'zebra', 'f'), testAnimal(3, 'zebra', 'f')], {
    x: 7,
    y: 11,
    defId: 'meadow',
    meters: metersAt(T0, { cuddle: 0 }),
    ...over,
  });
  return { ...createNewGame(T0, 'p1', 1), level: 90, objects: [meadow, { ...testPath(10, 7, 13), trash: 3 }], nextId: 100 };
}

describe('care bonus', () => {
  it('caring the last low meter starts a 6 hour bonus and says so once', () => {
    const r = careCuddle(zoo(), T0);
    expect(habitat(r.state).careBonusUntil).toBe(T0 + CARE_BONUS_MS);
    expect(r.events.filter((e) => e.type === 'careBonus')).toEqual([{ type: 'careBonus', habitatId: H, until: T0 + CARE_BONUS_MS }]);
    expect(r.events.findIndex((e) => e.type === 'careBonus')).toBeGreaterThan(r.events.findIndex((e) => e.type === 'xpGained'));
  });

  it('a care that leaves another meter below 90% starts no bonus', () => {
    const below = CARE_BONUS_THRESHOLD - 0.05;
    const r = careCuddle(zoo({ meters: metersAt(T0, { cuddle: 0, water: below }) }), T0);
    expect(habitat(r.state).careBonusUntil).toBe(0);
    expect(r.events.some((e) => e.type === 'careBonus')).toBe(false);
  });

  it('caring again during a bonus extends it silently', () => {
    const first = careCuddle(zoo(), T0).state;
    const later = T0 + 2 * HOUR_MS;
    const refilled = { ...first, objects: first.objects.map((o) => (o.id === H ? { ...habitat(first), meters: metersAt(later, { cuddle: 0 }) } : o)) };
    const r = careCuddle(refilled, later);
    expect(habitat(r.state).careBonusUntil).toBe(later + CARE_BONUS_MS);
    expect(r.events.some((e) => e.type === 'careBonus')).toBe(false);
    // The attractiveness does not change on an extension, so the admissions are not settled again.
    expect(r.state.mainBuilding.settledAt).toBe(T0);
  });

  it('the bonus multiplies the habitat attractiveness by 1.2 until it ends', () => {
    const plain = zoo();
    const until = T0 + CARE_BONUS_MS;
    const bonus = careCuddle(plain, T0).state;
    const total = (s: GameState, at: number) => attractivenessOf(s, habitat(s), at).total;
    expect(total(bonus, T0)).toBeCloseTo(total(plain, T0) * CARE_BONUS_FACTOR);
    expect(attractivenessOf(bonus, habitat(bonus), T0).careBonus).toBe(CARE_BONUS_FACTOR);
    expect(total(bonus, until)).toBeCloseTo(total(plain, until) * CARE_BONUS_FACTOR);
    const ended = advanceTime(bonus, until + 1).state;
    expect(habitat(ended).careBonusUntil).toBe(0);
    expect(total(ended, until + 1)).toBeCloseTo(total(plain, until + 1));
    expect(attractivenessOf(ended, habitat(ended), until + 1).careBonus).toBe(1);
  });

  it('a bonus ending while the game is closed pays its own hours at the bonus rate', () => {
    const withBonus = zoo({ careBonusUntil: T0 + CARE_BONUS_MS });
    const withoutBonus = zoo();
    const bonusVisitors = visitorsPerHour(withBonus, T0);
    const plainVisitors = visitorsPerHour(withoutBonus, T0);
    expect(bonusVisitors).toBeCloseTo(plainVisitors * CARE_BONUS_FACTOR);
    const now = T0 + 10 * HOUR_MS;
    const r = advanceTime(withBonus, now);
    const expected = Math.floor((6 * bonusVisitors + 4 * plainVisitors) * TICKET_PRICE);
    expect(pendingMainBuilding(r.state, now)).toBe(expected);
    expect(r.state.mainBuilding.settledAt).toBe(T0 + CARE_BONUS_MS);
  });

  it('the admissions before the bonus are paid at the plain rate', () => {
    const plain = zoo({ meters: metersAt(T0 + HOUR_MS, { cuddle: 0 }) });
    const now = T0 + HOUR_MS;
    const r = careCuddle(plain, now);
    expect(r.state.mainBuilding.settledAt).toBe(now);
    expect(r.state.mainBuilding.banked).toBeCloseTo(visitorsPerHour(plain, now) * TICKET_PRICE);
  });

  it('selling or moving away the last animal clears the bonus', () => {
    const one = zoo({ animals: [testAnimal(2, 'zebra', 'f')], careBonusUntil: T0 + CARE_BONUS_MS });
    const sold = run(one, { type: 'sellAnimal', habitatId: H, animalId: 2 }, T0).state;
    expect(habitat(sold).careBonusUntil).toBe(0);

    const target = testHabitat(5, [], { x: 0, y: 0, defId: 'meadow' });
    const two = { ...one, objects: [...one.objects, target] };
    const moved = run(two, { type: 'moveAnimal', fromHabitatId: H, animalId: 2, toHabitatId: 5 }, T0).state;
    expect(habitat(moved).careBonusUntil).toBe(0);

    // A habitat that keeps an animal keeps its bonus.
    const pair = zoo({ careBonusUntil: T0 + CARE_BONUS_MS });
    const kept = run(pair, { type: 'sellAnimal', habitatId: H, animalId: 2 }, T0).state;
    expect(habitat(kept).careBonusUntil).toBe(T0 + CARE_BONUS_MS);
  });
});

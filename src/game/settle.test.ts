import { describe, expect, it } from 'vitest';
import { HOUR_MS, TICKET_PRICE } from '../data';
import { applyCommand, type Command } from './commands';
import { pendingMainBuilding, visitorsPerHour } from './economy';
import { createNewGame } from './newGame';
import { testAnimal, testHabitat, testPath } from './testAnimal';
import { advanceTime } from './time';
import type { Animal, GameState } from './types';

// The admissions waiting in the main building do not jump when the zoo changes: a change counts from its own time on.

const T0 = 1_000_000;
const LATER = T0 + 3 * HOUR_MS;

/** A connected savanna at (7,11) with `animals`; the full path tile keeps new trash away. */
function zoo(animals: Animal[]): GameState {
  const h = testHabitat(1, animals, { x: 7, y: 11 });
  return { ...createNewGame(T0, 'p1', 1), level: 90, coins: 1_000_000, objects: [h, { ...testPath(10, 7, 13), trash: 3 }], nextId: 100 };
}
const mares = () => [testAnimal(2, 'zebra', 'f'), testAnimal(3, 'zebra', 'f')];

function run(state: GameState, cmd: Command, now: number): GameState {
  const r = applyCommand(state, cmd, now);
  if (!r.ok) throw new Error(`expected ok, got ${r.error}`);
  return r.state;
}

describe('waiting admissions', () => {
  const commands: Command[] = [
    { type: 'buyAnimal', habitatId: 1, speciesId: 'zebra', sex: 'm' },
    { type: 'sellAnimal', habitatId: 1, animalId: 2 },
    { type: 'place', kind: 'decor', defId: 'fountain', x: 8, y: 13 },
    { type: 'move', id: 1, x: 0, y: 0 },
    { type: 'sell', id: 10 },
  ];
  it.each(commands)('stay as they are at $type, and only later time counts with the new visitors', (cmd) => {
    const before = zoo(mares());
    const waiting = pendingMainBuilding(before, LATER);
    expect(waiting).toBeGreaterThan(0);
    const after = run(before, cmd, LATER);
    expect(visitorsPerHour(after, LATER)).not.toBeCloseTo(visitorsPerHour(before, LATER));
    expect(pendingMainBuilding(after, LATER)).toBe(waiting);
    const hour = visitorsPerHour(after, LATER + HOUR_MS) * TICKET_PRICE;
    expect(Math.abs(pendingMainBuilding(after, LATER + HOUR_MS) - waiting - hour)).toBeLessThanOrEqual(1);
  });

  it('count a cub as one until it grows up and as an adult after', () => {
    const cub: Animal = { ...testAnimal(4, 'zebra', 'f'), bornAt: T0, adultAt: T0 + HOUR_MS, motherId: 2, fatherId: 99 };
    const state = zoo([...mares(), cub]);
    const asCub = visitorsPerHour(state, T0) * TICKET_PRICE;
    const asAdult = visitorsPerHour(state, LATER) * TICKET_PRICE;
    expect(asCub).toBeGreaterThan(asAdult);
    const once = advanceTime(state, LATER).state;
    expect(once.mainBuilding.settledAt).toBe(T0 + HOUR_MS);
    expect(pendingMainBuilding(once, LATER)).toBe(Math.floor(asCub + 2 * asAdult));
    // The result does not depend on how often the time is advanced.
    const often = advanceTime(advanceTime(state, T0 + HOUR_MS / 2).state, LATER).state;
    expect(pendingMainBuilding(often, LATER)).toBe(pendingMainBuilding(once, LATER));
  });

  it('start to gather in a zoo that stood empty for longer than the accrual cap', () => {
    const empty = { ...zoo([]), objects: [], level: 1 };
    const day = T0 + 24 * HOUR_MS;
    const built = [
      { type: 'place', kind: 'path', defId: 'dirt', x: 7, y: 13 },
      { type: 'place', kind: 'habitat', defId: 'savanna', x: 7, y: 11 },
    ] satisfies Command[];
    const state = built.reduce<GameState>((s, cmd) => run(s, cmd, day), empty);
    expect(pendingMainBuilding(state, day)).toBe(0);
    expect(pendingMainBuilding(state, day + HOUR_MS)).toBe(Math.floor(visitorsPerHour(state, day) * TICKET_PRICE));
  });

  it('do not count a new cub for the time before its birth', () => {
    const state = zoo([testAnimal(2, 'zebra', 'f'), testAnimal(3, 'zebra', 'm')]);
    const before = visitorsPerHour(state, T0) * TICKET_PRICE;
    const h = state.objects[0]!;
    if (h.kind !== 'habitat') throw new Error('habitat expected');
    // The first pairing of a zoo never fails.
    const paired = { ...state, objects: [{ ...h, pairing: { maleId: 3, femaleId: 2, endsAt: LATER } }, state.objects[1]!] };
    const born = advanceTime(paired, LATER);
    expect(born.events.some((e) => e.type === 'born')).toBe(true);
    expect(pendingMainBuilding(born.state, LATER)).toBe(Math.floor(3 * before));
  });
});

describe('starAnimal', () => {
  it('keeps a starred animal from being sold until the star comes off', () => {
    const star = (starred: boolean): Command => ({ type: 'starAnimal', habitatId: 1, animalId: 2, starred });
    const sell: Command = { type: 'sellAnimal', habitatId: 1, animalId: 2 };
    const starred = run(zoo(mares()), star(true), T0);
    expect(applyCommand(starred, sell, T0)).toEqual({ ok: false, error: 'starred' });
    expect(applyCommand(starred, star(true), T0)).toEqual({ ok: false, error: 'notNeeded' });
    expect(applyCommand(run(starred, star(false), T0), sell, T0).ok).toBe(true);
  });
});

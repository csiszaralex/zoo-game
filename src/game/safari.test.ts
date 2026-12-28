import { describe, expect, it } from 'vitest';
import { ALL_GENES, HOUR_MS, SAFARI_CARDS, SAFARI_FEED, SAFARI_FLAT_COST, SAFARI_FUEL, SAFARI_MIN_STEPS, SAFARI_REFILL, SAFARI_REGIONS, SAFARI_SIZE, SAFARI_START, SAFARI_TRIPS_MAX, SAFARI_UNLOCK_LEVEL, getGene, getSpecies } from '../data';
import { migrate } from '../save/migrate';
import { gameStateSchema } from '../save/schema';
import { applyCommand, type Command } from './commands';
import { stockCapacity } from './economy';
import { animalResale } from './genetics';
import { goalCoins } from './goals';
import { createNewGame } from './newGame';
import { canDrive, safariCoins, safariQuarry, safariSteps, safariStuck, safariTrips, trackDirection } from './safari';
import type { GameState, SafariCard, SafariTrip } from './types';

const DAY = 24 * HOUR_MS;
const NOW = 100 * DAY + HOUR_MS;
const zoo: GameState = { ...createNewGame(NOW, 'p', 1), level: 20, coins: 100_000, premium: 10 };

/** The state after commands that all succeed. */
function after(state: GameState, cmds: Command[], at = NOW): GameState {
  return cmds.reduce((s, cmd) => {
    const r = applyCommand(s, cmd, at);
    if (!r.ok) throw new Error(`${cmd.type}: ${r.error}`);
    return r.state;
  }, state);
}
const error = (state: GameState, cmd: Command, at = NOW) => {
  const r = applyCommand(state, cmd, at);
  return r.ok ? null : r.error;
};
const start: Command = { type: 'startSafari', region: 'highland' };

const UP = SAFARI_START - SAFARI_SIZE;
/** A trip on flat, empty ground with the animal in the top left corner, changed by `cards` and `more`. */
function onTrip(cards: Record<number, Partial<SafariCard>> = {}, more: Partial<SafariTrip> = {}): GameState {
  const s = after(zoo, [start]);
  const trip: SafariTrip = {
    ...s.safari.trip!,
    cards: s.safari.trip!.cards.map((_, i) => ({ rough: false, hides: i === 0 ? 'animal' : 'nothing', open: i === SAFARI_START, ...cards[i] })),
    ...more,
  };
  return { ...s, safari: { ...s.safari, trip } };
}

describe('the trips', () => {
  it('one comes a day, a few wait, and a clock set back takes none away', () => {
    const none = { ...zoo, safari: { ...zoo.safari, trips: 0, day: 100 } };
    expect([99, 100, 101, 102, 103, 120].map((day) => safariTrips(none, day * DAY))).toEqual([0, 0, 1, 2, 3, SAFARI_TRIPS_MAX]);
  });

  it('starting takes one, only one runs at a time, and setting the clock back and forth gives no more', () => {
    let s: GameState = { ...zoo, safari: { ...zoo.safari, trips: 1, day: 100 } };
    s = after(s, [start]);
    expect(error(s, start)).toBe('noTrip');
    s = after(s, [{ type: 'endSafari' }]);
    expect(error(s, start)).toBe('noTrip');
    expect(error(s, start, NOW - 5 * DAY)).toBe('noTrip');
    s = after(s, [start, { type: 'endSafari' }], NOW + DAY);
    expect(error(s, start, NOW - DAY)).toBe('noTrip');
    expect(error(s, start, NOW + DAY)).toBe('noTrip');
  });

  it('none start below the unlock level or where the player knows no species', () => {
    expect(error({ ...zoo, level: SAFARI_UNLOCK_LEVEL - 1 }, start)).toBe('noTrip');
    expect(error({ ...zoo, level: SAFARI_UNLOCK_LEVEL }, start)).toBeNull();
    expect(error({ ...zoo, level: SAFARI_UNLOCK_LEVEL }, { type: 'startSafari', region: 'jungle' })).toBe('noTrip');
  });

  it('the tracks seen before the start are of the animal that is met, a species the player can buy', () => {
    for (let made = 0; made < 40; made++) {
      const s = { ...zoo, safari: { ...zoo.safari, made } };
      for (const region of SAFARI_REGIONS) {
        const quarry = safariQuarry(s, region)!;
        expect(getSpecies(quarry.speciesId).unlockLevel).toBeLessThanOrEqual(zoo.level);
        expect(after(s, [{ type: 'startSafari', region }]).safari.trip!.geneId).toBe(quarry.id);
      }
    }
    expect(new Set(Array.from({ length: 40 }, (_, made) => safariQuarry({ ...zoo, safari: { ...zoo.safari, made } }, 'highland')!.id)).size).toBeGreaterThan(5);
  });

  it('every board has its cards, the animal far enough, and can be saved', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const s = after({ ...zoo, rng: seed }, [start]);
      const { cards } = s.safari.trip!;
      const count = (kind: SafariCard['hides']) => cards.filter((c) => c.hides === kind).length;
      expect(cards).toHaveLength(SAFARI_SIZE ** 2);
      expect({ tracks: count('tracks'), coins: count('coins'), feed: count('feed'), flat: count('flat') }).toEqual(SAFARI_CARDS);
      expect(count('animal')).toBe(1);
      expect(safariSteps(cards.findIndex((c) => c.hides === 'animal'), SAFARI_START)).toBeGreaterThanOrEqual(SAFARI_MIN_STEPS);
      expect(cards[SAFARI_START]).toEqual({ rough: false, hides: 'nothing', open: true });
      expect(gameStateSchema.safeParse(s).success).toBe(true);
    }
  });
});

describe('driving', () => {
  const drive = (to: number): Command => ({ type: 'driveSafari', to });

  it('goes one card at a time, along the rows and columns, and hard ground takes more fuel', () => {
    const s = onTrip({ [UP]: { rough: true } });
    expect([UP - 1, UP - SAFARI_SIZE, SAFARI_START, -1, 99].map((to) => error(s, drive(to)))).toEqual(['noFuel', 'noFuel', 'noFuel', 'noFuel', 'noFuel']);
    expect(after(s, [drive(SAFARI_START + 1)]).safari.trip!.fuel).toBe(SAFARI_FUEL - 1);
    expect(after(s, [drive(UP)]).safari.trip).toMatchObject({ at: UP, fuel: SAFARI_FUEL - 2 });
    expect(error(zoo, drive(UP))).toBe('noTrip');
  });

  it('the row above does not follow the end of a row', () => {
    expect(canDrive(onTrip({}, { at: 5 }).safari.trip!, 4)).toBe(false);
  });

  it('coins and feed are paid at once, but only the first time', () => {
    const s = onTrip({ [UP]: { hides: 'coins' }, [UP - 1]: { hides: 'feed' } }, { feed: 'grass' });
    const coins = goalCoins(s, NOW);
    const r = after(s, [drive(UP), drive(UP - 1), drive(UP), drive(UP - 1)]);
    expect(r.coins).toBe(s.coins + coins);
    expect(r.stock.grass).toBe(s.stock.grass + SAFARI_FEED);
    expect(r.safari.trip).toMatchObject({ coins, feedGot: SAFARI_FEED, fuel: SAFARI_FUEL - 4 });
  });

  it('feed fills the store only', () => {
    const s = onTrip({ [UP]: { hides: 'feed' } }, { feed: 'grass' });
    const cap = stockCapacity(s, 'grass');
    const r = after({ ...s, stock: { ...s.stock, grass: cap - 3 } }, [drive(UP)]);
    expect(r.stock.grass).toBe(cap);
    expect(r.safari.trip!.feedGot).toBe(3);
  });

  it('a flat tyre takes fuel once, never below zero', () => {
    const flat = { [UP]: { hides: 'flat' } } as const;
    expect(after(onTrip(flat), [drive(UP)]).safari.trip!.fuel).toBe(SAFARI_FUEL - 1 - SAFARI_FLAT_COST);
    expect(after(onTrip({ [UP]: { hides: 'flat', open: true } }), [drive(UP)]).safari.trip!.fuel).toBe(SAFARI_FUEL - 1);
    const last = after(onTrip(flat, { fuel: 1 }), [drive(UP)]).safari.trip!;
    expect(last.fuel).toBe(0);
    expect(safariStuck(last)).toBe(true);
  });

  it('the tracks point the way to the animal', () => {
    const { trip } = onTrip().safari;
    expect(trackDirection(trip!, SAFARI_START)).toEqual({ dx: -1, dy: -1 });
    expect(trackDirection(trip!, SAFARI_SIZE)).toEqual({ dx: 0, dy: -1 });
    expect(trackDirection(trip!, 3)).toEqual({ dx: -1, dy: 0 });
  });

  it('one refill a trip, for premium', () => {
    const s = onTrip({}, { fuel: 0 });
    expect(safariStuck(s.safari.trip!)).toBe(true);
    const r = after(s, [{ type: 'refillSafari' }]);
    expect(r.premium).toBe(s.premium - SAFARI_REFILL.premium);
    expect(r.safari.trip!.fuel).toBe(SAFARI_REFILL.fuel);
    expect(safariStuck(r.safari.trip!)).toBe(false);
    expect(error(r, { type: 'refillSafari' })).toBe('notNeeded');
    expect(error({ ...s, premium: SAFARI_REFILL.premium - 1 }, { type: 'refillSafari' })).toBe('notEnoughPremium');
    expect(error(zoo, { type: 'refillSafari' })).toBe('noTrip');
  });
});

describe('the end of a trip', () => {
  const withHabitats = after(zoo, [
    { type: 'place', kind: 'habitat', defId: 'meadow', x: 2, y: 2 },
    { type: 'place', kind: 'habitat', defId: 'meadow', x: 8, y: 2 },
  ]);
  const [first, second] = withHabitats.objects.filter((o) => o.kind === 'habitat').map((o) => o.id) as [number, number];
  /** At the silver fox, with a zebra in the second habitat. */
  const met: GameState = {
    ...after(withHabitats, [{ type: 'buyAnimal', habitatId: second, speciesId: 'zebra', sex: 'm' }]),
    safari: { ...zoo.safari, trip: { ...onTrip().safari.trip!, geneId: 'silverFox', at: 0 } },
  };

  it('going home without the animal ends it, and what was found stays', () => {
    const r = after(onTrip({ [UP]: { hides: 'coins' } }), [{ type: 'driveSafari', to: UP }, { type: 'endSafari' }]);
    expect(r.safari.trip).toBeNull();
    expect(r.coins).toBeGreaterThan(zoo.coins);
    expect(error(onTrip(), { type: 'endSafari', home: { habitatId: 1, sex: 'm' } })).toBe('notFound');
    expect(error(zoo, { type: 'endSafari' })).toBe('noTrip');
  });

  it('the animal moves in grown, tested, carrying one copy of its gene', () => {
    const r = after(met, [{ type: 'endSafari', home: { habitatId: first, sex: 'f' } }]);
    const h = r.objects.find((o) => o.id === first);
    const animal = h?.kind === 'habitat' ? h.animals[0]! : null;
    expect(animal).toMatchObject({ speciesId: 'fox', sex: 'f', geneTested: true, motherId: null, fatherId: null, adultAt: NOW });
    expect(animal!.genes).toEqual({ silverFox: 1, crossFox: 0 });
    expect(r.coins).toBe(met.coins);
    expect(r.safari.trip).toBeNull();
    expect(gameStateSchema.safeParse(r).success).toBe(true);
    expect(getGene('silverFox').speciesId).toBe('fox');
  });

  it('does not move in with others or into no habitat, and the trip goes on waiting', () => {
    expect(error(met, { type: 'endSafari', home: { habitatId: second, sex: 'f' } })).toBe('wrongSpecies');
    expect(error(met, { type: 'endSafari', home: { habitatId: 999, sex: 'f' } })).toBe('notFound');
    expect(error(met, { type: 'driveSafari', to: 1 })).toBe('noFuel');
    expect(error(met, { type: 'refillSafari' })).toBe('noTrip');
  });

  it('letting it go pays coins, never less than moving it in and selling it', () => {
    const trip = met.safari.trip!;
    expect(after(met, [{ type: 'endSafari' }])).toMatchObject({ coins: met.coins + safariCoins(met, trip, NOW), safari: { trip: null } });
    expect(safariCoins(met, { ...trip, geneId: 'goldenZebra' }, NOW)).toBe(2 * goalCoins(met, NOW));
    for (const { id } of ALL_GENES) {
      const s = after({ ...met, safari: { ...met.safari, trip: { ...trip, geneId: id } } }, [{ type: 'endSafari', home: { habitatId: first, sex: 'm' } }]);
      const h = s.objects.find((o) => o.id === first);
      const resale = h?.kind === 'habitat' ? animalResale(h.animals[0]!) : Infinity;
      expect(safariCoins(met, { ...trip, geneId: id }, NOW), id).toBeGreaterThanOrEqual(resale);
    }
  });
});

it('a save from before the safari starts with every trip that can wait', () => {
  const { safari: _, ...old } = zoo;
  const parsed = migrate({ ...old, version: 1 });
  expect(parsed.safari.trip).toBeNull();
  expect(safariTrips(parsed, NOW)).toBe(SAFARI_TRIPS_MAX);
});

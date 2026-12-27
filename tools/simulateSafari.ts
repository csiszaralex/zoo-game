// How often a safari trip reaches its animal, by how the player drives, over many random grids:
//   pnpm simulate-safari
import { SAFARI_REFILL, SAFARI_SIZE, SAFARI_START, SAFARI_MIN_STEPS } from '../src/data';
import { applyCommand, canDrive, cardCost, createNewGame, safariFound, safariSteps, safariStuck, trackDirection, type GameState, type SafariTrip } from '../src/game';
import { mulberry32 } from '../src/game/random';

const TRIPS = 4000;
let seed = 1;
const random = (): number => {
  const { value, next } = mulberry32(seed);
  seed = next;
  return value;
};
const options = (trip: SafariTrip) => trip.cards.map((_, i) => i).filter((i) => canDrive(trip, i));

/** Drives anywhere, rather onto cards not turned over yet. */
function wanderer(trip: SafariTrip): number {
  const all = options(trip);
  const closed = all.filter((i) => !trip.cards[i]!.open);
  const from = closed.length > 0 ? closed : all;
  return from[Math.floor(random() * from.length)]!;
}

/** Cards the animal can still be under, by what is open. */
function suspects(trip: SafariTrip): number[] {
  return trip.cards.map((_, i) => i).filter((i) => {
    if (trip.cards[i]!.open || safariSteps(i, SAFARI_START) < SAFARI_MIN_STEPS) return false;
    return trip.cards.every((c, from) => {
      if (!c.open || c.hides !== 'tracks') return true;
      const { dx, dy } = trackDirection(trip, from);
      return dx === Math.sign((i % SAFARI_SIZE) - (from % SAFARI_SIZE)) && dy === Math.sign(Math.floor(i / SAFARI_SIZE) - Math.floor(from / SAFARI_SIZE));
    });
  });
}

/** Fuel to reach every card from `from` over the ground that is seen. */
function fuelFrom(trip: SafariTrip, from: number): number[] {
  const fuel = trip.cards.map((_, i) => (i === from ? 0 : Infinity));
  for (let n = 0; n < trip.cards.length; n++) {
    trip.cards.forEach((c, i) => trip.cards.forEach((_, j) => {
      if (safariSteps(i, j) === 1) fuel[i] = Math.min(fuel[i]!, fuel[j]! + cardCost(c));
    }));
  }
  return fuel;
}

/** Drives where the cards the animal can be under are nearest on average. */
function tracker(trip: SafariTrip): number {
  const left = suspects(trip);
  const score = (i: number) => {
    const fuel = fuelFrom(trip, i);
    return cardCost(trip.cards[i]!) + left.reduce((sum, s) => sum + fuel[s]!, 0) / left.length - (trip.cards[i]!.open ? 0 : 0.3);
  };
  return options(trip).map((i) => ({ i, s: score(i) })).sort((a, b) => a.s - b.s)[0]!.i;
}

function run(state: GameState, drive: (trip: SafariTrip) => number, refill: boolean) {
  const did = (r: ReturnType<typeof applyCommand>) => {
    if (!r.ok) throw new Error(r.error);
    return r.state;
  };
  let s = did(applyCommand(state, { type: 'startSafari', region: 'highland' }, 0));
  let steps = 0;
  for (;;) {
    const trip = s.safari.trip!;
    if (safariFound(trip)) return { found: 1, steps, trip, refills: trip.refilled ? 1 : 0 };
    if (safariStuck(trip)) {
      if (!refill || trip.refilled) return { found: 0, steps, trip, refills: trip.refilled ? 1 : 0 };
      s = did(applyCommand(s, { type: 'refillSafari' }, 0));
      if (safariStuck(s.safari.trip!)) return { found: 0, steps, trip, refills: 1 };
      continue;
    }
    s = did(applyCommand(s, { type: 'driveSafari', to: drive(trip) }, 0));
    steps++;
  }
}

for (const [name, drive, refill, trait] of [['wanders', wanderer, false], ['follows the tracks', tracker, false], [`follows them, +${SAFARI_REFILL.fuel} fuel`, tracker, true], ['follows them, explorer park', tracker, false, 'explorer']] as const) {
  const all = Array.from({ length: TRIPS }, (_, i) => run({ ...createNewGame(0, 'sim', i + 1), level: 20, premium: 100, traits: trait ? [trait] : [] }, drive, refill));
  const mean = (of: (r: (typeof all)[number]) => number) => (all.reduce((n, r) => n + of(r), 0) / TRIPS).toFixed(2);
  const opened = (kind: string) => mean((r) => r.trip.cards.filter((c) => c.open && c.hides === kind).length);
  console.log(`${name}: found ${mean((r) => r.found)}, steps ${mean((r) => r.steps)}, coins ${opened('coins')}, feed ${opened('feed')}, flats ${opened('flat')}, refills ${mean((r) => r.refills)}`);
}

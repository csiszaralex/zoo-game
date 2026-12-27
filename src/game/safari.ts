import {
  ALL_STOCK, SAFARI_CARDS, SAFARI_CHOICE_PREMIUM, SAFARI_FEED, SAFARI_FLAT_COST, SAFARI_MIN_STEPS, SAFARI_REFILL, SAFARI_REGIONS, SAFARI_ROAD_COST, SAFARI_ROUGH_CHANCE,
  SAFARI_ROUGH_COST, SAFARI_SIZE, SAFARI_START, SAFARI_TRIPS_MAX, SAFARI_UNLOCK_LEVEL, SPECIES_WITH_MODEL, getGene, safariGenes, type GeneDef, type SafariRegion, type StockItem,
} from '../data';
import { dayOf } from './day';
import { everyone } from './family';
import { animalResale } from './genetics';
import { goalCoins } from './goals';
import { stockCapacity } from './economy';
import { drawRandom, mulberry32, pickRandom } from './random';
import { parkRules } from './traits';
import type { GameState, SafariCard, SafariTrip } from './types';

// The safari: the player drives from card to card over a grid, every step costs fuel, and the tracks found on the way point
// to an animal. What is found is paid at once, so running out of fuel only loses the animal.

/** How many trips wait at `now`: one more every day, up to SAFARI_TRIPS_MAX. */
export function safariTrips(state: Pick<GameState, 'safari'>, now: number): number {
  const { trips, day } = state.safari;
  return Math.min(SAFARI_TRIPS_MAX, trips + Math.max(0, dayOf(now) - day));
}

/** The gene whose carrier is in `region` for the next trip, or null while the player knows no species there. It is drawn again after every trip, so where the player knows few species it can come back. */
export function safariQuarry(state: Pick<GameState, 'safari' | 'seed' | 'level'>, region: SafariRegion): GeneDef | null {
  const genes = safariGenes(region, state.level);
  if (genes.length === 0) return null;
  const { value } = mulberry32((state.seed + state.safari.made * 7919 + SAFARI_REGIONS.indexOf(region) * 104729) >>> 0);
  return genes[Math.floor(value * genes.length)]!;
}

/** The genes the player can choose to look for in `region`: only of species the zoo ever had, so that premium buys no new species. */
export function safariChoices(state: GameState, region: SafariRegion): GeneDef[] {
  const had = new Set(everyone(state).map((a) => a.speciesId));
  return safariGenes(region, state.level).filter((g) => had.has(g.speciesId));
}

const xy = (i: number) => ({ x: i % SAFARI_SIZE, y: Math.floor(i / SAFARI_SIZE) });

/** Steps between two cards. */
export function safariSteps(a: number, b: number): number {
  const [p, q] = [xy(a), xy(b)];
  return Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
}

/** Which way the animal is from card `i`: -1, 0 or 1 along x (right) and y (down). */
export function trackDirection(trip: Pick<SafariTrip, 'cards'>, i: number): { dx: number; dy: number } {
  const [from, to] = [xy(i), xy(trip.cards.findIndex((c) => c.hides === 'animal'))];
  return { dx: Math.sign(to.x - from.x), dy: Math.sign(to.y - from.y) };
}

export const cardCost = (card: Pick<SafariCard, 'rough'>): number => (card.rough ? SAFARI_ROUGH_COST : SAFARI_ROAD_COST);

/** Whether the car has reached the animal. */
export const safariFound = (trip: SafariTrip): boolean => trip.cards[trip.at]!.hides === 'animal';

/** Whether the car can drive to card `i` now. */
export const canDrive = (trip: SafariTrip, i: number): boolean =>
  !safariFound(trip) && trip.cards[i] !== undefined && safariSteps(trip.at, i) === 1 && cardCost(trip.cards[i]) <= trip.fuel;

/** Whether there is no card left the fuel is enough for. */
export const safariStuck = (trip: SafariTrip): boolean => !safariFound(trip) && !trip.cards.some((_, i) => canDrive(trip, i));

/** Shuffled cards with the animal far enough from the start. Draws from state.rng. */
function dealCards(state: GameState): { cards: SafariCard[]; state: GameState } {
  let next = state;
  const all = Array.from({ length: SAFARI_SIZE ** 2 }, (_, i) => i);
  const animal = pickRandom(next, all.filter((i) => safariSteps(i, SAFARI_START) >= SAFARI_MIN_STEPS));
  next = animal.state;
  const hides = new Map<number, SafariCard['hides']>([[animal.item, 'animal']]);
  let free = all.filter((i) => i !== animal.item && i !== SAFARI_START);
  for (const [kind, count] of Object.entries(SAFARI_CARDS) as [keyof typeof SAFARI_CARDS, number][]) {
    for (let n = 0; n < count; n++) {
      const spot = pickRandom(next, free);
      next = spot.state;
      hides.set(spot.item, kind);
      free = free.filter((i) => i !== spot.item);
    }
  }
  const cards = all.map((i): SafariCard => {
    const draw = drawRandom(next);
    next = draw.state;
    return { rough: i !== SAFARI_START && draw.value < SAFARI_ROUGH_CHANCE, hides: hides.get(i) ?? 'nothing', open: i === SAFARI_START };
  });
  return { cards, state: next };
}

/** Starts a trip to `region`, or null when none can start (nothing to look for there, no trip left, one is running). `chosen` is looked for in place of the quarry there, for SAFARI_CHOICE_PREMIUM. */
export function startTrip(state: GameState, region: SafariRegion, now: number, chosen?: string): GameState | null {
  const quarry = safariQuarry(state, region);
  const trips = safariTrips(state, now);
  if (state.level < SAFARI_UNLOCK_LEVEL || !quarry || trips === 0 || state.safari.trip) return null;
  const dealt = dealCards(state);
  const fed = new Set<StockItem>(SPECIES_WITH_MODEL.filter((s) => s.unlockLevel <= state.level).map((s) => s.feed));
  const feed = pickRandom(dealt.state, ALL_STOCK.filter((s) => fed.has(s.id)));
  const trip: SafariTrip = {
    region, geneId: chosen ?? quarry.id, cards: dealt.cards, at: SAFARI_START, fuel: parkRules(state).safariFuel, refilled: false, feed: feed.item.id, coins: 0, feedGot: 0,
  };
  const premium = state.premium - (chosen === undefined ? 0 : SAFARI_CHOICE_PREMIUM);
  return { ...feed.state, premium, safari: { trips: trips - 1, day: Math.max(state.safari.day, dayOf(now)), made: state.safari.made + 1, trip } };
}

/** Drives to card `to` and turns it over; what it hides is paid at once. `canDrive` must hold. */
export function driveTo(state: GameState, trip: SafariTrip, to: number, now: number): { state: GameState; found: SafariCard['hides'] | null } {
  const card = trip.cards[to]!;
  const found = card.open ? null : card.hides;
  const coins = found === 'coins' ? goalCoins(state, now) : 0;
  const feed = found === 'feed' ? Math.max(0, Math.min(SAFARI_FEED, stockCapacity(state, trip.feed) - state.stock[trip.feed])) : 0;
  const next: SafariTrip = {
    ...trip,
    at: to,
    cards: trip.cards.map((c, i) => (i === to ? { ...c, open: true } : c)),
    fuel: Math.max(0, trip.fuel - cardCost(card) - (found === 'flat' ? SAFARI_FLAT_COST : 0)),
    coins: trip.coins + coins,
    feedGot: trip.feedGot + feed,
  };
  return {
    state: { ...state, coins: state.coins + coins, stock: { ...state.stock, [trip.feed]: state.stock[trip.feed] + feed }, safari: { ...state.safari, trip: next } },
    found,
  };
}

/** Coins for letting the animal found go: never less than what it would sell for from a habitat. */
export function safariCoins(state: GameState, trip: SafariTrip, now: number): number {
  return Math.max(2 * goalCoins(state, now), animalResale(getGene(trip.geneId)));
}

/** The trip's one refill. */
export const refillTrip = (state: GameState, trip: SafariTrip): GameState => ({
  ...state,
  premium: state.premium - SAFARI_REFILL.premium,
  safari: { ...state.safari, trip: { ...trip, fuel: trip.fuel + SAFARI_REFILL.fuel, refilled: true } },
});

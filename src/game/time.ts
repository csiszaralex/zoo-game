import { BREEDING, FIRST_PAIRING_MS, getSpecies, liveGenesOf, steerPremium, type ParkRules, type Sex, type SpeciesDef } from '../data';
import type { GameEvent } from './commands';
import { hadCub, isAdult, kinship } from './family';
import { payFirstSteps } from './firstSteps';
import { inheritGenes, steered } from './genetics';
import { addXp } from './progression';
import { drawRandom, pickRandom } from './random';
import type { Animal, CentreObj, GameState, HabitatObj } from './types';
import { attractiveness, settleAdmissions } from './economy';
import { dropTrash, trashIntervalMs, trashSaturated } from './trash';
import { findHabitat, pickName, withHabitat } from './zoo';

// The passing of time (spec "Hogyan telnek az események"): event times are drawn from the saved random state and
// stored in the habitats (births, pairings), the breeding centre (nursery and gene test jobs) and GameState.trashAt
// (the next piece of trash); a habitat's care bonus end (careBonusUntil) is set by the care command. advanceTime
// processes the due ones in time order. A closed game catches up the same way
// as an open one, and the result does not depend on how often it is called.

const SEXES: readonly Sex[] = ['m', 'f'];

/** Places left in the habitat for `species`: a running pairing holds one for its cub. */
export function freeSlots(h: HabitatObj, species: SpeciesDef): number {
  return species.maxAdults - h.animals.length - (h.pairing ? 1 : 0);
}

/** Animals that may breed on their own: not in the running pairing. */
function freeAnimals(h: HabitatObj): Animal[] {
  return h.animals.filter((a) => a.id !== h.pairing?.maleId && a.id !== h.pairing?.femaleId);
}

/** The earliest time the habitat holds an adult male and an adult female (out of any pairing); null without both. */
export function pairSince(h: HabitatObj): number | null {
  const earliest = (sex: Sex) => {
    const times = freeAnimals(h).filter((a) => a.sex === sex).map((a) => a.adultAt);
    return times.length > 0 ? Math.min(...times) : null;
  };
  const male = earliest('m');
  const female = earliest('f');
  return male === null || female === null ? null : Math.max(male, female);
}

/** How much kinship lowers a pair's chance of a cub: 1 for strangers, 0.5 for siblings. */
export function kinshipFactor(state: GameState, maleId: number, femaleId: number): number {
  return Math.max(0, 1 - BREEDING.kinshipPenalty * kinship(state, maleId, femaleId));
}

/** Coins a paid pairing of `species` costs. */
export function pairFee(species: SpeciesDef): number {
  return Math.round(species.cost * BREEDING.pairFeeRate);
}

/** Coins the nursery and the gene test cost for an animal of `species`. */
export function nurseryFee(species: SpeciesDef): number {
  return Math.round(species.cost * BREEDING.nurseryFeeRate);
}
export function geneTestFee(species: SpeciesDef, rules: ParkRules): number {
  return Math.round(species.cost * rules.geneTestFeeRate);
}

/** Whether a pairing started now is the zoo's first try for a cub: none was ever born and no pairing runs. It is short and sure. */
function isFirstPairing(state: GameState): boolean {
  return !hadCub(state) && !state.objects.some((o) => o.kind === 'habitat' && o.pairing);
}

/** How long a paid pairing started now takes. */
export function pairingMs(state: GameState, species: SpeciesDef): number {
  return isFirstPairing(state) ? FIRST_PAIRING_MS : BREEDING.pairMs[species.rarity - 1]!;
}

/** Chance that a paid pairing started now gives a cub: the rarity's chance lowered by the pair's kinship; 1 for the first. */
export function pairChance(state: GameState, maleId: number, femaleId: number): number {
  if (isFirstPairing(state)) return 1;
  const male = state.objects.flatMap((o) => (o.kind === 'habitat' ? o.animals : [])).find((a) => a.id === maleId);
  if (!male) return 0;
  return BREEDING.pairChance[getSpecies(male.speciesId).rarity - 1]! * kinshipFactor(state, maleId, femaleId);
}

/**
 * Gives every habitat whose pair may breed on its own (and that has room) a birth time if it has none, drawn from an
 * exponential wait after `from` or after the pair grows up, whichever is later; clears it where none may come. Returns
 * the same state object when nothing changed.
 */
function schedule(state: GameState, from: number): GameState {
  let next = state;
  for (const o of state.objects) {
    if (o.kind !== 'habitat') continue;
    const since = pairSince(o);
    const first = o.animals[0];
    const species = first && getSpecies(first.speciesId);
    const meanMs = species ? BREEDING.spontaneousMeanMs[species.rarity - 1]! : Infinity;
    const eligible = since !== null && species !== undefined && freeSlots(o, species) > 0 && Number.isFinite(meanMs);
    if (!eligible) {
      if (o.birthAt !== null) next = withHabitat(next, { ...o, birthAt: null });
      continue;
    }
    if (o.birthAt !== null) continue;
    const draw = drawRandom(next);
    const delay = -Math.log(1 - draw.value) * meanMs;
    next = withHabitat(draw.state, { ...o, birthAt: Math.max(from, since) + delay });
  }
  return next;
}

/** A cub of `mother` and `father` born in habitat `h` at `at`, with its XP; shared by spontaneous births and pairings. */
export function giveBirth(
  state: GameState,
  h: HabitatObj,
  mother: Animal,
  father: Animal,
  at: number,
): { state: GameState; events: GameEvent[] } {
  const species = getSpecies(mother.speciesId);
  const sexDraw = pickRandom(state, SEXES);
  const named = pickName(sexDraw.state, species.id, sexDraw.item);
  const inherited = inheritGenes(named.state, mother, father, liveGenesOf(species.id));
  const cub: Animal = {
    id: inherited.state.nextId,
    speciesId: species.id,
    sex: sexDraw.item,
    name: named.name,
    bornAt: at,
    adultAt: at + BREEDING.growMs[species.rarity - 1]!,
    motherId: mother.id,
    fatherId: father.id,
    genes: inherited.genes,
    restUntil: 0,
    geneTested: false,
  };
  // A cub raises the visitors: the admissions up to `at` are banked at the visitors before it.
  const settled = settleAdmissions(inherited.state, at, attractiveness(state, at));
  const withCub = { ...withHabitat(settled, { ...h, animals: [...h.animals, cub] }), nextId: cub.id + 1 };
  const xp = species.xp.feed * BREEDING.birthXpRate;
  const gained = addXp(withCub, xp);
  const born: GameEvent = { type: 'born', habitatId: h.id, animalId: cub.id, speciesId: species.id, name: cub.name, xp };
  return { state: gained.state, events: [born, ...gained.events] };
}

/** A due spontaneous birth in `h` at `at`: a random adult pair, a cub with the kinship-lowered chance, then no birth time. */
function spontaneousBirth(state: GameState, h: HabitatObj, at: number): { state: GameState; events: GameEvent[] } {
  const cleared = { ...h, birthAt: null };
  let next = withHabitat(state, cleared);
  const adults = freeAnimals(h).filter((a) => isAdult(a, at));
  const males = adults.filter((a) => a.sex === 'm');
  const females = adults.filter((a) => a.sex === 'f');
  if (freeSlots(h, getSpecies(h.animals[0]!.speciesId)) === 0 || males.length === 0 || females.length === 0) return { state: next, events: [] };
  const father = pickRandom(next, males);
  const mother = pickRandom(father.state, females);
  const chance = drawRandom(mother.state);
  next = chance.state;
  if (chance.value >= kinshipFactor(next, father.item.id, mother.item.id)) return { state: next, events: [] };
  return giveBirth(next, cleared, mother.item, father.item, at);
}

/** The end of the pairing running in `h` at `at`: a cub with pairChance, otherwise both animals rest and the premium of a steered gene comes back. */
function pairingEnd(state: GameState, h: HabitatObj, at: number): { state: GameState; events: GameEvent[] } {
  const pairing = h.pairing!;
  const cleared = { ...h, pairing: null };
  const draw = drawRandom(state);
  // While the zoo had no cub its pairing cannot fail, a second one started beside the first included.
  const chance = hadCub(state) ? pairChance(state, pairing.maleId, pairing.femaleId) : 1;
  const next = withHabitat(draw.state, cleared);
  const male = h.animals.find((a) => a.id === pairing.maleId)!;
  const female = h.animals.find((a) => a.id === pairing.femaleId)!;
  const { steer } = pairing;
  const parent = (a: Animal) => (steer?.animalId === a.id ? steered(a, steer.geneId) : a);
  if (draw.value < chance) return giveBirth(next, cleared, parent(female), parent(male), at);
  const restUntil = at + BREEDING.restMs;
  const rested = {
    ...cleared,
    animals: cleared.animals.map((a) => (a.id === male.id || a.id === female.id ? { ...a, restUntil } : a)),
  };
  const failed = withHabitat(next, rested);
  if (!steer) return { state: failed, events: [{ type: 'pairingFailed', habitatId: h.id }] };
  const premium = steerPremium(getSpecies(male.speciesId));
  return { state: { ...failed, premium: failed.premium + premium }, events: [{ type: 'pairingFailed', habitatId: h.id, premium }] };
}

type Due =
  | { kind: 'birth' | 'pairing' | 'careBonusEnd' | 'grown'; h: HabitatObj; at: number }
  | { kind: 'job'; centre: CentreObj; slot: number; at: number }
  | { kind: 'trash'; at: number };

/**
 * Gives the next piece of trash a time one interval after `from` when none is set, there are visitors and a connected
 * path tile can still take it (trashSaturated). Returns the same state object when nothing changed.
 */
function scheduleTrash(state: GameState, from: number): GameState {
  if (state.trashAt !== null) return state;
  const interval = trashIntervalMs(state, from);
  if (interval === null || trashSaturated(state)) return state;
  return { ...state, trashAt: from + interval };
}

/** A due piece of trash: it drops (dropTrash), and the next one is one interval later, or none (no visitors, no room). */
function trashDue(state: GameState, at: number): GameState {
  // A piece changes the trash penalty, never the attractiveness: worked out once for the three uses below.
  const attr = attractiveness(state, at);
  if (trashIntervalMs(state, at, attr) === null) return { ...state, trashAt: null };
  // The piece may lower the visitors: the admissions up to `at` are banked at the visitors before it (settleAdmissions).
  const dropped = dropTrash(settleAdmissions(state, at, attr));
  const interval = trashIntervalMs(dropped, at, attr);
  return { ...dropped, trashAt: interval === null || trashSaturated(dropped) ? null : at + interval };
}

/**
 * The end of a centre job: the place is free again; a nursery cub is grown up (its adultAt was brought
 * forward when it came in), a tested animal's genes are known.
 */
function jobEnd(state: GameState, centre: CentreObj, slot: number): { state: GameState; events: GameEvent[] } {
  const place = centre.slots[slot]!;
  const job = place.job!;
  const slots = centre.slots.map((s, i) => (i === slot ? { ...s, job: null } : s));
  let next: GameState = { ...state, objects: state.objects.map((o) => (o.id === centre.id ? { ...centre, slots } : o)) };
  const h = findHabitat(next, job.habitatId);
  if (place.kind === 'geneTest' && h) {
    next = withHabitat(next, { ...h, animals: h.animals.map((a) => (a.id === job.animalId ? { ...a, geneTested: true } : a)) });
  }
  const type = place.kind === 'nursery' ? 'grownUp' : 'geneTested';
  return { state: next, events: [{ type, habitatId: job.habitatId, animalId: job.animalId }] };
}

/**
 * The end of `h`'s care bonus at `at`: the admissions up to `at` are banked while the bonus still counts
 * (careBonusActive is true at careBonusUntil), then it is cleared. The next piece of trash keeps its time.
 */
function careBonusEnd(state: GameState, h: HabitatObj, at: number): GameState {
  return withHabitat(settleAdmissions(state, at), { ...h, careBonusUntil: 0 });
}

/**
 * When a cub grows up: it draws fewer visitors from then on, so the admissions up to `at` are banked at the visitors of
 * the moment before.
 */
const cubGrown = (state: GameState, at: number): GameState => settleAdmissions(state, at, attractiveness(state, at - 1));

/**
 * The earliest event due by `now`: a spontaneous birth, the end of a pairing, of a care bonus or of a centre job, a
 * piece of trash, a cub growing up since the admissions were last settled.
 */
function nextDue(state: GameState, now: number): Due | null {
  let due: Due | null = state.trashAt !== null && state.trashAt <= now ? { kind: 'trash', at: state.trashAt } : null;
  const consider = (kind: 'birth' | 'pairing' | 'careBonusEnd' | 'grown', h: HabitatObj, at: number | undefined | null) => {
    if (at === null || at === undefined || at > now) return;
    if (!due || at < due.at) due = { kind, h, at };
  };
  for (const o of state.objects) {
    if (o.kind === 'centre') {
      o.slots.forEach((s, slot) => {
        if (s.job && s.job.endsAt <= now && (!due || s.job.endsAt < due.at)) due = { kind: 'job', centre: o, slot, at: s.job.endsAt };
      });
    }
    if (o.kind !== 'habitat') continue;
    consider('pairing', o, o.pairing?.endsAt);
    consider('birth', o, o.birthAt);
    if (o.careBonusUntil > 0) consider('careBonusEnd', o, o.careBonusUntil);
    for (const a of o.animals) if (a.motherId !== null && a.adultAt > state.mainBuilding.settledAt) consider('grown', o, a.adultAt);
  }
  return due;
}

/**
 * Processes every event due by `now` in time order (rescheduling after each one at its own time) and schedules what
 * has become possible. Calling it again with the same `now` returns the same state object.
 */
export function advanceTime(state: GameState, now: number): { state: GameState; events: GameEvent[] } {
  const reschedule = (s: GameState, from: number) => scheduleTrash(schedule(s, from), from);
  let next = reschedule(state, now);
  const events: GameEvent[] = [];
  for (let due = nextDue(next, now); due; due = nextDue(next, now)) {
    if (due.kind === 'trash') {
      next = reschedule(trashDue(next, due.at), due.at);
      continue;
    }
    if (due.kind === 'careBonusEnd') {
      next = reschedule(careBonusEnd(next, due.h, due.at), due.at);
      continue;
    }
    if (due.kind === 'grown') {
      next = cubGrown(next, due.at);
      continue;
    }
    const r =
      due.kind === 'job'
        ? jobEnd(next, due.centre, due.slot)
        : due.kind === 'birth'
          ? spontaneousBirth(next, due.h, due.at)
          : pairingEnd(next, due.h, due.at);
    events.push(...r.events);
    next = reschedule(r.state, due.at);
  }
  // Every command is followed by advanceTime (gameStore dispatch), so a step is paid right when it is reached.
  const steps = payFirstSteps(next);
  return { state: steps.state, events: [...events, ...steps.events] };
}

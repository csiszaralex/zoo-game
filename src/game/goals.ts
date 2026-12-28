import {
  BIN_ID, GOAL_ADMISSIONS_MS, GOAL_COINS, HOUR_MS, NOW_GOALS, NOW_GOALS_PER_DAY, OPENING_GOALS, OWN_GOAL_PREMIUM, SPECIES_WITH_MODEL, TICKET_PRICE,
  WEEK_GOALS, WEEK_GOAL_PREMIUM, ALL_GENES, ALL_SHOPS, getGene, getSpecies, type GeneDef, type NowGoal, type OpeningGoal, type SpeciesDef, type WeekGoal,
} from '../data';
import { careBonusActive } from './careBonus';
import type { Command, CommandResult, GameEvent } from './commands';
import { dayOf } from './day';
import { groundTrash, visitorsPerHour } from './economy';
import { everyone, hadCub } from './family';
import { variantOf } from './genetics';
import type { Animal, GameState, Goals, HabitatObj, OwnGoal } from './types';

// The goals (spec docs/superpowers/specs/2026-12-24-goals-design.md): the opening ones of a new game, then one for now,
// one for the week and one the player picks. They never expire and are swapped for free. Progress is read from the game
// events and the state; nothing here draws a random number or gives XP, so the rest of the game runs the same with them.

/** Weeks start on Monday (the epoch was a Thursday). */
const weekOf = (now: number): number => Math.floor((dayOf(now) + 3) / 7);

/** The goals of a game that starts with (`opening`) or without the opening ones. */
export function newGoals(opening: boolean): Goals {
  return { opening: opening ? [...OPENING_GOALS] : [], now: null, nowDay: 0, nowPaid: 0, week: null, weekPaid: 0, own: null };
}

const habitatsOf = (state: GameState): HabitatObj[] => state.objects.filter((o): o is HabitatObj => o.kind === 'habitat' && o.animals.length > 0);
const isBorn = (a: Animal): boolean => a.motherId !== null;

/** Whether the cub of `e` is the first of its species ever born in the zoo. */
function isNewCub(state: GameState, e: Extract<GameEvent, { type: 'born' }>): boolean {
  return !everyone(state).some((a) => a.speciesId === e.speciesId && isBorn(a) && a.id < e.animalId);
}

/** Whether event `e` counts toward a goal of this kind. */
function counts(state: GameState, kind: NowGoal | WeekGoal, e: GameEvent): boolean {
  switch (kind) {
    case 'bonus':
      return e.type === 'careBonus';
    case 'shop':
      return e.type === 'collected' && e.target !== 'main';
    case 'cuddle':
      return e.type === 'xpGained' && e.care === 'cuddle';
    case 'clean':
      return e.type === 'cleaned';
    case 'cub':
      return e.type === 'born';
    case 'newCub':
      return e.type === 'born' && isNewCub(state, e);
  }
}

function openingReached(state: GameState, goal: OpeningGoal, events: readonly GameEvent[]): boolean {
  switch (goal) {
    case 'species':
      return new Set(habitatsOf(state).map((h) => h.animals[0]!.speciesId)).size >= 2;
    case 'decor':
      return state.objects.some((o) => o.kind === 'decor' && o.defId !== BIN_ID);
    // A cub of a second species: its first one, while another species already had one.
    case 'cub':
      return events.some((e) => e.type === 'born' && isNewCub(state, e) && everyone(state).some((a) => isBorn(a) && a.speciesId !== e.speciesId));
    case 'bonus':
    case 'clean':
    case 'shop':
      return events.some((e) => counts(state, goal, e));
  }
}

/** Whether the player can work on an opening goal now, without waiting hours for its chance. */
function openingPossible(state: GameState, goal: OpeningGoal): boolean {
  switch (goal) {
    // "A second species" to a park without a first one would make no sense.
    case 'species':
    case 'bonus':
      return habitatsOf(state).length > 0;
    case 'clean':
      return groundTrash(state) > 0 || state.objects.some((o) => o.kind === 'decor' && o.defId === BIN_ID && o.fill > 0);
    case 'shop':
      return ALL_SHOPS.some((s) => s.unlockLevel <= state.level);
    case 'decor':
      return true;
    case 'cub':
      return hadCub(state) && new Set(habitatsOf(state).map((h) => h.animals[0]!.speciesId)).size >= 2;
  }
}

/** The opening goal on show: the first one that can be done now, or null. */
export const openingGoal = (state: GameState): OpeningGoal | null => state.goals.opening.find((g) => openingPossible(state, g)) ?? null;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** How many times a goal for now asks for its kind in this zoo; 0 when it makes no sense here. */
function nowTarget(state: GameState, kind: NowGoal, now: number): number {
  const habitats = habitatsOf(state);
  switch (kind) {
    case 'bonus':
      return Math.min(3, habitats.filter((h) => !careBonusActive(h, now)).length);
    case 'shop':
      return state.objects.some((o) => o.kind === 'shop') ? 3 : 0;
    case 'cuddle':
      return Math.min(5, habitats.length);
    case 'clean':
      return state.trashAt !== null || groundTrash(state) > 0 ? 5 : 0;
    case 'cub':
      return habitats.some((h) => h.animals.some((a) => a.sex === 'm') && h.animals.some((a) => a.sex === 'f')) ? 1 : 0;
  }
}

function weekTarget(state: GameState, kind: WeekGoal): number {
  switch (kind) {
    case 'newCub': {
      const bred = new Set(everyone(state).filter(isBorn).map((a) => a.speciesId));
      return SPECIES_WITH_MODEL.some((s) => s.unlockLevel <= state.level && !bred.has(s.id)) ? 1 : 0;
    }
    case 'bonus':
      return clamp(3 * habitatsOf(state).length, 5, 20);
    case 'cub':
      return 5;
    case 'clean':
      return 20;
  }
}

/** The next kind after `after` in `kinds` that makes sense in this zoo, as a fresh goal; null when no other does. */
function pick<K extends string>(kinds: readonly K[], after: K | undefined, target: (kind: K) => number): { kind: K; target: number; progress: number } | null {
  const from = after === undefined ? -1 : kinds.indexOf(after);
  for (let i = 1; i <= kinds.length; i++) {
    const kind = kinds[(from + i) % kinds.length]!;
    const n = kind === after ? 0 : target(kind);
    if (n > 0) return { kind, target: n, progress: 0 };
  }
  return null;
}

const pickNow = (state: GameState, now: number) => pick(NOW_GOALS, state.goals.now?.kind, (k) => nowTarget(state, k, now));
const pickWeek = (state: GameState) => pick(WEEK_GOALS, state.goals.week?.kind, (k) => weekTarget(state, k));

/** Whether a goal is reached (and paid): it stays in the state until the next one may come. */
export const goalDone = (g: { target: number; progress: number }): boolean => g.progress >= g.target;

/** Coins a goal for now pays in this zoo at `now`, in whole tens. */
export function goalCoins(state: GameState, now: number): number {
  const admissions = (visitorsPerHour(state, now) * TICKET_PRICE * GOAL_ADMISSIONS_MS) / HOUR_MS;
  return Math.max(GOAL_COINS, Math.round(admissions / 10) * 10);
}

function ownReached(state: GameState, own: OwnGoal): boolean {
  return everyone(state).some((a) => (own.kind === 'species' ? a.speciesId === own.id : variantOf(a) === own.id));
}

/** What the player can pick as the own goal: the species and the colour variants the zoo never had. */
export function ownGoalChoices(state: GameState): { species: SpeciesDef[]; variants: GeneDef[] } {
  const all = everyone(state);
  const species = new Set(all.map((a) => a.speciesId));
  const variants = new Set(all.map(variantOf));
  const withModel = new Set(SPECIES_WITH_MODEL.map((s) => s.id));
  return {
    species: SPECIES_WITH_MODEL.filter((s) => !species.has(s.id)),
    variants: ALL_GENES.filter((g) => g.textureReady && withModel.has(g.speciesId) && !variants.has(g.id)),
  };
}

/**
 * Counts `events` (those of one command or tick, `state` being the zoo after them) toward the goals, pays the reached
 * ones and brings the next ones. The game store runs it after every command and tick. Returns the same state object when
 * nothing changed.
 */
export function trackGoals(state: GameState, events: readonly GameEvent[], now: number): { state: GameState; events: GameEvent[] } {
  let goals = state.goals;
  let { coins, premium } = state;
  const done: GameEvent[] = [];
  const pay = (goal: DoneGoal, c: number, p: number) => {
    coins += c;
    premium += p;
    done.push({ type: 'goalDone', goal, coins: c, premium: p });
  };

  const reached = goals.opening.filter((g) => openingReached(state, g, events));
  if (reached.length > 0) {
    for (const kind of reached) pay({ scope: 'opening', kind }, GOAL_COINS, 0);
    goals = { ...goals, opening: goals.opening.filter((g) => !reached.includes(g)) };
  }
  if (goals.own && ownReached(state, goals.own)) {
    pay({ scope: 'own', own: goals.own }, 0, OWN_GOAL_PREMIUM);
    goals = { ...goals, own: null };
  }
  const advance = <G extends { kind: NowGoal | WeekGoal; target: number; progress: number }>(g: G | null): G | null => {
    if (!g || goalDone(g)) return g;
    const n = events.filter((e) => counts(state, g.kind, e)).length;
    return n === 0 ? g : { ...g, progress: Math.min(g.target, g.progress + n) };
  };
  const nowGoal = advance(goals.now);
  if (nowGoal && nowGoal !== goals.now) {
    goals = { ...goals, now: nowGoal };
    if (goalDone(nowGoal)) {
      pay({ scope: 'now', kind: nowGoal.kind, target: nowGoal.target }, goalCoins(state, now), 0);
      const today = Math.max(goals.nowDay, dayOf(now));
      goals = { ...goals, nowDay: today, nowPaid: today > goals.nowDay ? 1 : goals.nowPaid + 1 };
    }
  }
  const weekGoal = advance(goals.week);
  if (weekGoal && weekGoal !== goals.week) {
    goals = { ...goals, week: weekGoal };
    if (goalDone(weekGoal)) {
      pay({ scope: 'week', kind: weekGoal.kind, target: weekGoal.target }, 0, WEEK_GOAL_PREMIUM);
      goals = { ...goals, weekPaid: weekOf(now) };
    }
  }

  // The next goals: for now once no opening one can be done, for the week once the first steps are behind.
  const mayPayNow = dayOf(now) > goals.nowDay || goals.nowPaid < NOW_GOALS_PER_DAY;
  if (openingGoal({ ...state, goals }) === null && (!goals.now || goalDone(goals.now)) && mayPayNow) {
    const next = pickNow({ ...state, goals }, now);
    if (next) goals = { ...goals, now: next };
  }
  if (state.firstSteps === null && (!goals.week || goalDone(goals.week)) && weekOf(now) > goals.weekPaid) {
    const next = pickWeek({ ...state, goals });
    if (next) goals = { ...goals, week: next };
  }
  return goals === state.goals ? { state, events: [] } : { state: { ...state, coins, premium, goals }, events: done };
}

/** A reached goal, as its event names it. */
export type DoneGoal =
  | { scope: 'opening'; kind: OpeningGoal }
  | { scope: 'now'; kind: NowGoal; target: number }
  | { scope: 'week'; kind: WeekGoal; target: number }
  | { scope: 'own'; own: OwnGoal };

/** Swaps the goal on show for another one, for free; its progress is lost. An opening goal goes to the end of the list, if another one can take its place. */
export function swapGoal(state: GameState, cmd: Extract<Command, { type: 'swapGoal' }>, now: number): CommandResult {
  const { goals } = state;
  const notNeeded: CommandResult = { ok: false, error: 'notNeeded' };
  const swapped = (next: Partial<Goals>): CommandResult => ({ ok: true, state: { ...state, goals: { ...goals, ...next } }, events: [] });
  const shown = openingGoal(state);
  if (cmd.goal === 'now' && shown) {
    const opening = [...goals.opening.filter((g) => g !== shown), shown];
    return openingGoal({ ...state, goals: { ...goals, opening } }) === shown ? notNeeded : swapped({ opening });
  }
  const current = goals[cmd.goal];
  if (!current || goalDone(current)) return notNeeded;
  if (cmd.goal === 'now') {
    const next = pickNow(state, now);
    return next ? swapped({ now: next }) : notNeeded;
  }
  const next = pickWeek(state);
  return next ? swapped({ week: next }) : notNeeded;
}

/** Picks the player's own goal, or gives it up (null). */
export function setOwnGoal(state: GameState, cmd: Extract<Command, { type: 'setOwnGoal' }>): CommandResult {
  const { own } = cmd;
  if (own) {
    const { species, variants } = ownGoalChoices(state);
    if (!(own.kind === 'species' ? species : variants).some((d) => d.id === own.id)) return { ok: false, error: 'notFound' };
  }
  return { ok: true, state: { ...state, goals: { ...state.goals, own } }, events: [] };
}

/** The species the own goal is about (a variant's own species). */
export const ownGoalSpecies = (own: OwnGoal): SpeciesDef => getSpecies(own.kind === 'species' ? own.id : getGene(own.id).speciesId);

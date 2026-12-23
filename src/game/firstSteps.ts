import { FIRST_STEPS, FIRST_STEPS_PREMIUM, FIRST_STEP_COINS, type FirstStep } from '../data';
import type { GameEvent } from './commands';
import { hadCub } from './family';
import { connectedObjectIds } from './grid';
import type { GameState, HabitatObj } from './types';

// The first steps of a new game (spec docs/superpowers/specs/2026-12-23-first-steps-design.md). Each is read from the
// state, so the player may do them in any order and in any way; `firstSteps` in the state only remembers which were
// paid, so selling and rebuilding pays nothing again.

const habitatsOf = (state: GameState): HabitatObj[] => state.objects.filter((o): o is HabitatObj => o.kind === 'habitat');

const hasPair = (h: HabitatObj): boolean => h.animals.some((a) => a.sex === 'm') && h.animals.some((a) => a.sex === 'f');

/** Whether an animal here was fed and watered since it came: both meters were filled after the first one's arrival. */
function wasFed(h: HabitatObj): boolean {
  const first = h.animals[0];
  return first !== undefined && h.meters.feed.lastFilledAt > first.bornAt && h.meters.water.lastFilledAt > first.bornAt;
}

const REACHED: Readonly<Record<FirstStep, (state: GameState) => boolean>> = {
  habitat: (s) => habitatsOf(s).length > 0,
  path: (s) => {
    const connected = connectedObjectIds(s);
    return habitatsOf(s).some((h) => connected.has(h.id));
  },
  pair: (s) => habitatsOf(s).some(hasPair),
  stock: (s) => s.stock.grass > 0 && s.stock.water > 0,
  care: (s) => habitatsOf(s).some(wasFed),
  collect: (s) => s.mainBuilding.lastCollectedAt > s.createdAt,
  shop: (s) => s.objects.some((o) => o.kind === 'shop'),
  cub: hadCub,
};

/** The step the player should do next, or null when the list is done, skipped, or was never there (an older save). */
export function nextFirstStep(state: GameState): FirstStep | null {
  const done = state.firstSteps;
  return done === null ? null : (FIRST_STEPS.find((s) => !done.includes(s)) ?? null);
}

/** The habitat the pair and cub steps are about: the first one that can still do the step. */
export function firstStepHabitat(state: GameState): HabitatObj | null {
  const step = nextFirstStep(state);
  if (step === 'pair') return habitatsOf(state).find((h) => !hasPair(h)) ?? null;
  if (step === 'cub') return habitatsOf(state).find((h) => hasPair(h) && !h.pairing) ?? null;
  return null;
}

/** Pays every step reached and not paid yet; the last one ends the list. Returns the same state object when there is none. */
export function payFirstSteps(state: GameState): { state: GameState; events: GameEvent[] } {
  const paid = state.firstSteps;
  if (paid === null) return { state, events: [] };
  const reached = FIRST_STEPS.filter((s) => !paid.includes(s) && REACHED[s](state));
  if (reached.length === 0) return { state, events: [] };
  const done = [...paid, ...reached];
  const finished = done.length === FIRST_STEPS.length;
  const events = reached.map((step, i): GameEvent => {
    const last = finished && i === reached.length - 1;
    return { type: 'firstStep', step, coins: FIRST_STEP_COINS, premium: last ? FIRST_STEPS_PREMIUM : 0 };
  });
  return {
    state: {
      ...state,
      coins: state.coins + reached.length * FIRST_STEP_COINS,
      premium: state.premium + (finished ? FIRST_STEPS_PREMIUM : 0),
      firstSteps: finished ? null : done,
    },
    events,
  };
}

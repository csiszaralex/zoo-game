import { namesFor, type Sex } from '../data';
import { pickRandom } from './random';
import type { CentreSlotKind } from '../data';
import type { Animal, CentreObj, GameState, HabitatObj } from './types';

// Helpers shared by the commands (src/game/commands.ts) and the passing of time (src/game/time.ts).

export function findHabitat(state: GameState, id: number): HabitatObj | undefined {
  const o = state.objects.find((x) => x.id === id);
  return o?.kind === 'habitat' ? o : undefined;
}

export function withHabitat(state: GameState, h: HabitatObj): GameState {
  return { ...state, objects: state.objects.map((o) => (o.id === h.id ? h : o)) };
}

/** All animals in the zoo, in every habitat. */
export function allAnimals(state: GameState): Animal[] {
  return state.objects.flatMap((o) => (o.kind === 'habitat' ? o.animals : []));
}

/** A name for a new animal from its species' list, preferring one no animal in the zoo has; draws from state.rng. */
export function pickName(state: GameState, speciesId: string, sex: Sex): { name: string; state: GameState } {
  const list = namesFor(speciesId, sex);
  const taken = new Set(allAnimals(state).map((a) => a.name));
  const free = list.filter((n) => !taken.has(n));
  const { item, state: next } = pickRandom(state, free.length > 0 ? free : list);
  return { name: item, state: next };
}

/** The zoo's breeding centre, if it has one. */
export function centreOf(state: GameState): CentreObj | undefined {
  return state.objects.find((o): o is CentreObj => o.kind === 'centre');
}

/** The kind of centre place the animal is in now (nursery or gene test), or null. */
export function inCentre(state: GameState, animalId: number): CentreSlotKind | null {
  return centreOf(state)?.slots.find((s) => s.job?.animalId === animalId)?.kind ?? null;
}

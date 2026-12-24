import { BREEDING } from '../data';
import type { Animal, GameState } from './types';

/** Whether the animal is grown up at `at`; a bought animal is adult from its arrival. */
export function isAdult(a: Animal, at: number): boolean {
  return at >= a.adultAt;
}

/** An animal of the zoo or of the studbook, with the habitat it lives in (null for a studbook animal). */
export function findAnimal(state: GameState, id: number): { animal: Animal; habitatId: number | null } | undefined {
  for (const o of state.objects) {
    if (o.kind !== 'habitat') continue;
    const animal = o.animals.find((a) => a.id === id);
    if (animal) return { animal, habitatId: o.id };
  }
  const gone = state.studbook.find((a) => a.id === id);
  return gone && { animal: gone, habitatId: null };
}

/** Every animal that ever lived in the zoo: the live ones and the studbook, by id. */
export function everyone(state: GameState): Animal[] {
  return [...state.objects.flatMap((o) => (o.kind === 'habitat' ? o.animals : [])), ...state.studbook].sort((a, b) => a.id - b.id);
}

/**
 * Every animal that ever lived, by id; built once per state object. A state is never changed in place (every command
 * returns a new one), so the map stays right for it; the reference player asks for kinship many times a step.
 */
const byIdCache = new WeakMap<GameState, ReadonlyMap<number, Animal>>();
function animalsById(state: GameState): ReadonlyMap<number, Animal> {
  let byId = byIdCache.get(state);
  if (!byId) {
    byId = new Map(everyone(state).map((a) => [a.id, a]));
    byIdCache.set(state, byId);
  }
  return byId;
}

/** Whether a cub was ever born in the zoo. */
export function hadCub(state: GameState): boolean {
  const born = (a: Animal) => a.motherId !== null;
  return state.studbook.some(born) || state.objects.some((o) => o.kind === 'habitat' && o.animals.some(born));
}

export function childrenOf(state: GameState, id: number): Animal[] {
  return everyone(state).filter((a) => a.motherId === id || a.fatherId === id);
}

/** Animals sharing a parent with `id`; `full` when they share both. */
export function siblingsOf(state: GameState, id: number): { animal: Animal; full: boolean }[] {
  const self = findAnimal(state, id)?.animal;
  if (!self) return [];
  const sameMother = (a: Animal) => self.motherId !== null && a.motherId === self.motherId;
  const sameFather = (a: Animal) => self.fatherId !== null && a.fatherId === self.fatherId;
  return everyone(state)
    .filter((a) => a.id !== id && (sameMother(a) || sameFather(a)))
    .map((animal) => ({ animal, full: sameMother(animal) && sameFather(animal) }));
}

/**
 * Coefficient of kinship (the chance that a gene drawn from each is the same copy by descent), from the recursion
 * phi(x, y) = (phi(x, father of y) + phi(x, mother of y)) / 2 on the later born of the two, and
 * phi(x, x) = (1 + phi(father, mother)) / 2. Unlike summing over common ancestors this stays exact when grandparents
 * are known too. An unknown parent counts as unrelated. The two sides share one budget of parent links, one more than
 * twice BREEDING.kinshipGenerations (the last step meets the common ancestor), so an ancestor up to that many
 * generations back on both sides still counts.
 */
export function kinship(state: GameState, aId: number, bId: number): number {
  const byId = animalsById(state);
  const memo = new Map<string, number>();
  const phi = (x: number | null, y: number | null, depth: number): number => {
    if (x === null || y === null || depth <= 0) return 0;
    const ax = byId.get(x);
    const ay = byId.get(y);
    if (!ax || !ay) return 0;
    const key = `${x}:${y}:${depth}`;
    const cached = memo.get(key);
    if (cached !== undefined) return cached;
    let value: number;
    if (x === y) value = (1 + phi(ax.fatherId, ax.motherId, depth - 1)) / 2;
    else {
      // Recurse on the later born; an ancestor is always born before its descendants.
      const [older, younger] = ay.bornAt > ax.bornAt || (ay.bornAt === ax.bornAt && y > x) ? [ax, ay] : [ay, ax];
      value = (phi(older.id, younger.fatherId, depth - 1) + phi(older.id, younger.motherId, depth - 1)) / 2;
    }
    memo.set(key, value);
    return value;
  };
  return phi(aId, bId, 2 * BREEDING.kinshipGenerations + 1);
}

export type Relation = 'parentChild' | 'siblings' | 'halfSiblings' | 'related';

/** The closest family tie between two animals, the same in either order; null for strangers. */
export function relation(state: GameState, aId: number, bId: number): Relation | null {
  const a = findAnimal(state, aId)?.animal;
  const b = findAnimal(state, bId)?.animal;
  if (!a || !b || a.id === b.id) return null;
  const isParent = (p: Animal, c: Animal) => c.motherId === p.id || c.fatherId === p.id;
  if (isParent(a, b) || isParent(b, a)) return 'parentChild';
  const sibling = siblingsOf(state, aId).find((s) => s.animal.id === bId);
  if (sibling) return sibling.full ? 'siblings' : 'halfSiblings';
  return kinship(state, aId, bId) > 0 ? 'related' : null;
}

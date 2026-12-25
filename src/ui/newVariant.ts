import { create } from 'zustand';
import { newVariantOf, type GameEvent, type GameState } from '../game';

/** A colour variant the zoo has for the first time: the gene id and the animal that shows it. */
export interface NewVariant {
  gene: string;
  animalId: number;
}

/** The new variants not yet celebrated (NewVariantDialog), oldest first. */
export const useNewVariantStore = create<{ queue: readonly NewVariant[] }>()(() => ({ queue: [] }));

/** Game event listener: a born or bought animal that shows a variant the zoo never had joins the queue. `state` is the zoo after the event. */
export function recordNewVariant(state: GameState, e: GameEvent): void {
  if (e.type !== 'born' && e.type !== 'animalBought') return;
  const gene = newVariantOf(state, e.animalId);
  if (gene) useNewVariantStore.setState((s) => ({ queue: [...s.queue, { gene, animalId: e.animalId }] }));
}

export function dismissNewVariant(): void {
  useNewVariantStore.setState((s) => ({ queue: s.queue.slice(1) }));
}

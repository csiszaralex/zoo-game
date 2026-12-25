import { create } from 'zustand';
import { finishedPage, newVariantOf, type GameEvent, type GameState } from '../game';

/** What the zoo reached for the first time: a colour variant (its gene id and the animal that shows it), or a finished page of the animal book. */
export type Celebration = { kind: 'variant'; gene: string; animalId: number } | { kind: 'page'; speciesId: string };

/** What is not yet celebrated (CelebrationDialog), oldest first. */
export const useCelebrationStore = create<{ queue: readonly Celebration[] }>()(() => ({ queue: [] }));

/** Game event listener: a born or bought animal that brings a new variant or finishes a page puts it in the queue. `state` is the zoo after the event. */
export function recordCelebration(state: GameState, e: GameEvent): void {
  if (e.type !== 'born' && e.type !== 'animalBought') return;
  const gene = newVariantOf(state, e.animalId);
  const speciesId = finishedPage(state, e.animalId);
  const news: Celebration[] = [];
  if (gene) news.push({ kind: 'variant', gene, animalId: e.animalId });
  if (speciesId) news.push({ kind: 'page', speciesId });
  if (news.length > 0) useCelebrationStore.setState((s) => ({ queue: [...s.queue, ...news] }));
}

export function dismissCelebration(): void {
  useCelebrationStore.setState((s) => ({ queue: s.queue.slice(1) }));
}

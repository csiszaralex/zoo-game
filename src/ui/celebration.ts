import { create } from 'zustand';
import { everyone, finishedPage, newVariantOf, type GameEvent, type GameState } from '../game';

/** What the zoo reached for the first time: a cub, a colour variant (its gene id and the animal that shows it), or a finished page of the animal book. */
export type Celebration = { kind: 'firstCub'; animalId: number } | { kind: 'variant'; gene: string; animalId: number } | { kind: 'page'; speciesId: string };

/** What is not yet celebrated (CelebrationDialog), oldest first. */
export const useCelebrationStore = create<{ queue: readonly Celebration[] }>()(() => ({ queue: [] }));

/** Game event listener: a born or bought animal that brings a new variant or finishes a page puts it in the queue. `state` is the zoo after the event. */
export function recordCelebration(state: GameState, e: GameEvent): void {
  if (e.type !== 'born' && e.type !== 'animalBought') return;
  const gene = newVariantOf(state, e.animalId);
  const speciesId = finishedPage(state, e.animalId);
  const news: Celebration[] = [];
  // A first cub of a new colour is celebrated for that.
  if (e.type === 'born' && !gene && everyone(state).filter((a) => a.motherId !== null).length === 1) news.push({ kind: 'firstCub', animalId: e.animalId });
  if (gene) news.push({ kind: 'variant', gene, animalId: e.animalId });
  if (speciesId) news.push({ kind: 'page', speciesId });
  if (news.length > 0) useCelebrationStore.setState((s) => ({ queue: [...s.queue, ...news] }));
}

/** Whether the first cub, `animalId`, waits for its dialog, which tells more than a toast. */
export const isCelebratedCub = (animalId: number): boolean =>
  useCelebrationStore.getState().queue.some((c) => c.kind === 'firstCub' && c.animalId === animalId);

/** Drops everything not yet celebrated: it happened in a park that another one replaced. */
export function forgetCelebrations(): void {
  useCelebrationStore.setState({ queue: [] });
}

export function dismissCelebration(): void {
  useCelebrationStore.setState((s) => ({ queue: s.queue.slice(1) }));
}

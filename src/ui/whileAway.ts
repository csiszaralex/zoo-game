import { CARE_TYPES, HOUR_MS, type CareType } from '../data';
import { connectedObjectIds, findAnimal, firstCareOfDay, parkRules, pendingMainBuilding, pendingShop, type Animal, type GameEvent, type GameState } from '../game';
import { t } from '../i18n/t';
import { sweepStep } from './sweep';

// What the "while you were away" card says (AwayCard, spec docs/superpowers/specs/2026-12-24-while-away-design.md).

type AnimalNews = Extract<GameEvent, { type: 'born' | 'grownUp' | 'geneTested' }>;

/** Whether the card tells this event, so no toast is needed for it. A failed pairing is no good news: it keeps its toast. */
export const isAwayNews = (e: GameEvent): e is AnimalNews => e.type === 'born' || e.type === 'grownUp' || e.type === 'geneTested';

/** The animals the events tell about that still live in the zoo, each with its habitat as of now, in the order of the events. */
export function awayAnimals(state: GameState, events: readonly GameEvent[]): { type: AnimalNews['type']; animal: Animal; habitatId: number }[] {
  return events.filter(isAwayNews).flatMap(({ type, animalId }) => {
    const habitat = state.objects.find((o) => o.kind === 'habitat' && o.animals.some((a) => a.id === animalId));
    const animal = findAnimal(state, animalId)?.animal;
    return habitat && animal ? [{ type, animal, habitatId: habitat.id }] : [];
  });
}

/** Every place with coins to collect at `at`: the main building and the connected shops. */
export function waitingCoins(state: GameState, at: number): { target: 'main' | number; coins: number }[] {
  const connected = connectedObjectIds(state);
  const shops = state.objects.flatMap((o) => (o.kind === 'shop' ? [{ target: o.id, coins: pendingShop(o, connected.has(o.id), at, parkRules(state)) }] : []));
  return [{ target: 'main' as const, coins: pendingMainBuilding(state, at) }, ...shops].filter((p) => p.coins > 0);
}

/** What to start with: the care most habitats wait for, or the stock when nothing can be cared for without buying some. */
export type AwayTip = { kind: 'care'; care: CareType; count: number; double: boolean } | { kind: 'stock' };

export function awayTip(state: GameState, at: number): AwayTip | null {
  const habitats = state.objects.filter((o) => o.kind === 'habitat');
  let best: Extract<AwayTip, { kind: 'care' }> | null = null;
  let short = false;
  for (const care of CARE_TYPES) {
    const steps = habitats.map((h) => ({ h, step: sweepStep(state, care, h.id, at) }));
    const ready = steps.filter(({ step }) => step && 'cmd' in step);
    short ||= steps.some(({ step }) => step && 'short' in step);
    if (ready.length > (best?.count ?? 0)) {
      best = { kind: 'care', care, count: ready.length, double: ready.some(({ h }) => firstCareOfDay(h, care, at)) };
    }
  }
  return best ?? (short ? { kind: 'stock' } : null);
}

/** How long ago the player was here, in whole hours or, from two days on, in whole days. */
export function lastSeenText(ms: number): string {
  const hours = Math.floor(ms / HOUR_MS);
  return hours < 48 ? t('away.hours', { hours }) : t('away.days', { days: Math.floor(hours / 24) });
}

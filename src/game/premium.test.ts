import { describe, expect, it } from 'vitest';
import { ALL_SPECIES, BREEDING, BREEDING_CENTRE, FINISH_UNLOCK_LEVEL, HOUR_MS, RESALE_RATE, SAFARI_CHOICE_PREMIUM, SAFARI_REGIONS, finishPremium, getGene, getSpecies, steerPremium } from '../data';
import { gameStateSchema } from '../save/schema';
import { applyCommand, type Command } from './commands';
import { cubVariantChances, steerableGenes, steered } from './genetics';
import { createNewGame } from './newGame';
import { safariChoices, safariQuarry } from './safari';
import { SOLD_CUB, testAnimal, testHabitat } from './testAnimal';
import { advanceTime } from './time';
import type { Animal, CentreObj, GameState, HabitatObj } from './types';

const NOW = 1_000 * HOUR_MS;
const fox = getSpecies('fox');
const carrier = (id: number, sex: 'm' | 'f', over: Partial<Animal> = {}): Animal => ({ ...testAnimal(id, 'fox', sex), genes: { silverFox: 1 }, geneTested: true, ...over });
const centre: CentreObj = { id: 9, kind: 'centre', defId: BREEDING_CENTRE.id, x: 0, y: 5, slots: [{ kind: 'nursery', job: null }, { kind: 'geneTest', job: null }] };

function zoo(animals: Animal[], over: Partial<GameState> = {}): GameState {
  return { ...createNewGame(NOW, 'p', 1), level: 20, coins: 1_000_000, premium: 50, firstSteps: null, studbook: [SOLD_CUB], objects: [testHabitat(1, animals), centre], nextId: 100, ...over };
}
function run(state: GameState, cmd: Command, at = NOW) {
  const r = applyCommand(state, cmd, at);
  if (!r.ok) throw new Error(r.error);
  return r.state;
}
const error = (state: GameState, cmd: Command, at = NOW) => {
  const r = applyCommand(state, cmd, at);
  return r.ok ? null : r.error;
};
const habitat = (s: GameState) => s.objects.find((o): o is HabitatObj => o.kind === 'habitat')!;
const pair = (steer?: { animalId: number; geneId: string }): Command => ({ type: 'startPairing', habitatId: 1, maleId: 1, femaleId: 2, ...(steer && { steer }) });

describe('finishing now', () => {
  const finish = (what: 'pairing' | 'centre', animalId = 1): Command => ({ type: 'finishNow', what, habitatId: 1, animalId });
  const couple = [carrier(1, 'm'), carrier(2, 'f')];

  it('costs premium for every hour begun of what is left', () => {
    expect([1, HOUR_MS, HOUR_MS + 1, 4 * HOUR_MS].map(finishPremium)).toEqual([2, 2, 4, 8]);
  });

  it('ends a pairing as if its time had come', () => {
    const paired = run(zoo(couple), pair());
    const left = habitat(paired).pairing!.endsAt - NOW;
    const s = run(paired, finish('pairing', 2));
    expect(s.premium).toBe(50 - finishPremium(left));
    const { state, events } = advanceTime(s, NOW);
    expect(habitat(state).pairing).toBeNull();
    expect(events.map((e) => e.type)).toContainEqual(expect.stringMatching(/^(born|pairingFailed)$/));
  });

  it('grows a cub in the nursery up, and shows the genes of a tested animal', () => {
    const cub = carrier(3, 'f', { geneTested: false, bornAt: NOW, adultAt: NOW + 24 * HOUR_MS });
    const inNursery = run(zoo([cub]), { type: 'startNursery', habitatId: 1, animalId: 3 });
    const grown = advanceTime(run(inNursery, finish('centre', 3)), NOW);
    expect(grown.events).toContainEqual({ type: 'grownUp', habitatId: 1, animalId: 3 });
    expect(habitat(grown.state).animals[0]!.adultAt).toBe(NOW);
    const inTest = run(grown.state, { type: 'startGeneTest', habitatId: 1, animalId: 3 });
    expect(habitat(advanceTime(run(inTest, finish('centre', 3)), NOW).state).animals[0]!.geneTested).toBe(true);
  });

  it('refuses without a job, below its level, without the premium, and once the time has come', () => {
    const paired = run(zoo(couple), pair());
    expect(error(zoo(couple), finish('pairing'))).toBe('notFound');
    expect(error(paired, finish('centre'))).toBe('notFound');
    expect(error({ ...paired, level: FINISH_UNLOCK_LEVEL - 1 }, finish('pairing'))).toBe('locked');
    expect(error({ ...paired, premium: 1 }, finish('pairing'))).toBe('notEnoughPremium');
    expect(error(paired, finish('pairing'), habitat(paired).pairing!.endsAt)).toBe('notNeeded');
  });

  // The hours it saves would otherwise turn premium into coins.
  it('makes no money: a cub never sells for more than its pairing cost', () => {
    expect(BREEDING.pairFeeRate).toBeGreaterThanOrEqual(RESALE_RATE);
  });
});

describe('steering a gene', () => {
  const steer = { animalId: 1, geneId: 'silverFox' };
  const couple = [carrier(1, 'm'), carrier(2, 'f')];

  it('makes the carrier pass it on every time, which doubles the chance of the colour', () => {
    const [male, female] = couple as [Animal, Animal];
    const chance = (m: Animal) => cubVariantChances(female, m, [getGene('silverFox')])[0]!.chance;
    expect([chance(male), chance(steered(male, 'silverFox'))]).toEqual([0.25, 0.5]);
    // With a mate that has none every cub carries it.
    const cubs = Array.from({ length: 40 }, (_, rng) => {
      const s = run(zoo([carrier(1, 'm'), carrier(2, 'f', { genes: { silverFox: 0 } })], { rng }), pair(steer));
      return habitat(advanceTime(s, habitat(s).pairing!.endsAt).state).animals.slice(2);
    }).flat();
    expect(cubs.length).toBeGreaterThan(20);
    expect(cubs.every((c) => c.genes.silverFox === 1)).toBe(true);
  });

  it('is paid at the start and comes back when no cub is born; the parent itself does not change', () => {
    const price = steerPremium(fox);
    const outcomes = Array.from({ length: 60 }, (_, rng) => {
      const s = run(zoo(couple, { rng }), pair(steer));
      expect(s.premium).toBe(50 - price);
      const { state, events } = advanceTime(s, habitat(s).pairing!.endsAt);
      expect(habitat(state).animals[0]!.genes).toEqual({ silverFox: 1 });
      const born = events.some((e) => e.type === 'born');
      expect(state.premium).toBe(born ? 50 - price : 50);
      return born;
    });
    expect(new Set(outcomes)).toEqual(new Set([true, false]));
  });

  it('takes only a known single copy, so it tells nothing about an untested animal', () => {
    expect(steerableGenes(carrier(1, 'm', { geneTested: false }))).toEqual([]);
    expect(error(zoo([carrier(1, 'm', { geneTested: false }), carrier(2, 'f')]), pair(steer))).toBe('notNeeded');
    expect(error(zoo([carrier(1, 'm', { genes: { silverFox: 2 } }), carrier(2, 'f')]), pair(steer))).toBe('notNeeded');
    expect(error(zoo(couple), pair({ animalId: 77, geneId: 'silverFox' }))).toBe('notFound');
    expect(error(zoo(couple, { premium: steerPremium(fox) - 1 }), pair(steer))).toBe('notEnoughPremium');
  });

  it('is in the save', () => {
    const s = run(zoo(couple), pair(steer));
    expect(gameStateSchema.parse(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
});

describe('choosing what the safari looks for', () => {
  const region = 'highland' as const;
  const had = (ids: string[]) => zoo([], { studbook: ids.map((id, i) => testAnimal(500 + i, id, 'f')) });
  const start = (geneId: string): Command => ({ type: 'startSafari', region, geneId });

  it('offers only species the zoo ever had, a sold one too', () => {
    expect(safariChoices(had([]), region)).toEqual([]);
    expect(new Set(safariChoices(had(['fox']), region).map((g) => g.speciesId))).toEqual(new Set(['fox']));
    for (const r of SAFARI_REGIONS) {
      const all = safariChoices(had(ALL_SPECIES.map((s) => s.id)), r);
      expect(all.every((g) => getSpecies(g.speciesId).unlockLevel <= 20)).toBe(true);
    }
  });

  it('starts a usual trip after the chosen one', () => {
    const s = had(['fox', 'wolf']);
    const other = safariChoices(s, region).find((g) => g.id !== safariQuarry(s, region)?.id)!;
    const out = run(s, start(other.id));
    expect(out.safari.trip!.geneId).toBe(other.id);
    expect(out.premium).toBe(50 - SAFARI_CHOICE_PREMIUM);
    expect(out.safari.trips).toBe(run(s, { type: 'startSafari', region }).safari.trips);
  });

  it('refuses a species the zoo never had, the one tracked there anyway, and one without the premium', () => {
    const s = had(['fox', 'wolf']);
    const tracked = safariQuarry(s, region)!;
    const other = safariChoices(s, region).find((g) => g.id !== tracked.id)!;
    expect(error(had([]), start('silverFox'))).toBe('notFound');
    expect(error(had([tracked.speciesId]), start(tracked.id))).toBe('notNeeded');
    expect(error({ ...s, premium: SAFARI_CHOICE_PREMIUM - 1 }, start(other.id))).toBe('notEnoughPremium');
    expect(error({ ...s, safari: { ...s.safari, trips: 0, day: Infinity } }, start(other.id))).toBe('noTrip');
  });
});

import { describe, expect, it } from 'vitest';
import { ALL_SHOPS, BASE_RULES, HOUR_MS, TICKET_PRICE, TRAIT_CHOICES, TRAIT_IDS, TRAIT_SWAP_HOURS, getShop, getSpecies, mainBuildingCapMs, type TraitId } from '../data';
import { applyCommand, type Command } from './commands';
import { attractivenessOf, pendingMainBuilding, pendingShop, visitorsPerHour } from './economy';
import { animalAttractiveness } from './genetics';
import { createNewGame } from './newGame';
import { testAnimal, testHabitat, testPath } from './testAnimal';
import { geneTestFee } from './time';
import { mainCapMs, openTraitChoice, parkRules, shopCapMs, traitCost } from './traits';
import type { DecorObj, GameState, HabitatObj, ShopObj } from './types';

const T0 = 1_800_000_000_000;

/** A park at level 60 with a zebra habitat, a decoration and a shop, all on the path from the entrance. */
function zoo(over: Partial<GameState> = {}): GameState {
  return {
    ...createNewGame(T0, 'test', 1),
    level: 60,
    coins: 1_000_000,
    trashAt: null,
    objects: [
      testPath(1, 7, 13),
      { ...testHabitat(2, [testAnimal(10, 'zebra', 'f'), testAnimal(11, 'zebra', 'm')]), x: 5, y: 12 },
      { id: 3, kind: 'decor', defId: 'fountain', x: 8, y: 12, fill: 0 } as DecorObj,
      { id: 4, kind: 'shop', defId: 'toyStore', x: 8, y: 13, lastCollectedAt: T0 } as ShopObj,
    ],
    nextId: 20,
    ...over,
  };
}

function ok(s: GameState, cmd: Command, now = T0) {
  const r = applyCommand(s, cmd, now);
  if (!r.ok) throw new Error(r.error);
  return r;
}
const pick = (s: GameState, trait: TraitId, now = T0) => ok(s, { type: 'pickTrait', trait }, now).state;

describe('trait data', () => {
  it('offers every trait once', () => {
    expect(TRAIT_CHOICES.flatMap((c) => c.traits).sort()).toEqual([...TRAIT_IDS].sort());
  });
});

describe('pickTrait', () => {
  it('is locked below its level, free the first time, and refused twice', () => {
    expect(applyCommand(zoo({ level: 34 }), { type: 'pickTrait', trait: 'night' }, T0)).toEqual({ ok: false, error: 'locked', level: 35 });
    const s = pick(zoo(), 'night');
    expect([s.traits, s.coins]).toEqual([['night'], 1_000_000]);
    expect(applyCommand(s, { type: 'pickTrait', trait: 'night' }, T0)).toEqual({ ok: false, error: 'notNeeded' });
  });

  it('replaces the trait of the same choice for hours of admissions, and leaves the others', () => {
    const s = pick(pick(zoo(), 'night'), 'explorer');
    const cost = Math.round(visitorsPerHour(s, T0) * TICKET_PRICE * TRAIT_SWAP_HOURS);
    expect(cost).toBeGreaterThan(0);
    expect(traitCost(s, 'family', visitorsPerHour(s, T0))).toBe(cost);
    const swapped = pick(s, 'family');
    expect([swapped.traits, swapped.coins]).toEqual([['explorer', 'family'], 1_000_000 - cost]);
    expect(applyCommand({ ...s, coins: cost - 1 }, { type: 'pickTrait', trait: 'family' }, T0)).toEqual({ ok: false, error: 'notEnoughCoins' });
  });

  it('says which choice waits', () => {
    expect(openTraitChoice(zoo({ level: 34 }))).toBeUndefined();
    expect(openTraitChoice(zoo({ level: 45 }))?.level).toBe(35);
    expect(openTraitChoice(zoo({ level: 45, traits: ['caring'] }))?.level).toBe(45);
    expect(openTraitChoice(zoo({ traits: ['caring', 'research', 'market'] }))).toBeUndefined();
  });

  it('pays the hours before it by the rules of then', () => {
    // A full main building: the longer cap starts to count now, not for the hours already past.
    const later = T0 + mainBuildingCapMs(60) + 2 * HOUR_MS;
    expect(pendingMainBuilding(pick(zoo(), 'night', later), later)).toBe(pendingMainBuilding(zoo(), later));
    expect(pendingMainBuilding(pick(zoo(), 'decorated', later), later)).toBe(pendingMainBuilding(zoo(), later));
  });

  it('collects the shops when their hours change, so nothing waiting in them is lost', () => {
    const s = pick(zoo(), 'market');
    const later = T0 + 17 * HOUR_MS;
    const r = ok(s, { type: 'pickTrait', trait: 'scenic' }, later);
    const waiting = pendingShop(s.objects[3] as ShopObj, true, later, parkRules(s));
    expect(waiting).toBe(4 * getShop('toyStore').earn);
    expect(r.events).toEqual([{ type: 'collected', target: 4, coins: waiting }]);
    expect(r.state.coins).toBe(s.coins - traitCost(s, 'scenic', visitorsPerHour(s, later)) + waiting);
  });
});

describe('the rules of the traits', () => {
  it('a park without one keeps the usual numbers', () => expect(parkRules(zoo())).toEqual(BASE_RULES));

  it('night: the main building gathers three hours longer', () => {
    expect(mainCapMs(zoo({ traits: ['night'] }))).toBe(mainBuildingCapMs(60) + 3 * HOUR_MS);
  });

  it('family and colourful: cubs and variants attract more', () => {
    const cub = { ...testAnimal(5, 'zebra', 'f'), adultAt: T0 + 1 };
    const base = getSpecies('zebra').attractiveness;
    expect(animalAttractiveness(cub, T0, [], parkRules({ traits: ['family'] }))).toBeCloseTo(base * 2);
    expect(parkRules({ traits: ['family', 'colourful'] })).toMatchObject({ cubRate: 2, variantRate: 2.5 });
  });

  it('caring: a running care bonus attracts more', () => {
    const total = (traits: TraitId[], careBonusUntil: number) => attractivenessOf(zoo({ traits }), { ...(zoo().objects[1] as HabitatObj), careBonusUntil }, T0).total;
    expect(total(['caring'], T0 + 1)).toBeCloseTo(total([], 0) * 1.3);
    expect(total(['caring'], 0)).toBeCloseTo(total([], 0));
  });

  it('research: a gene test takes half the money and time', () => {
    const zebra = getSpecies('zebra');
    const rules = parkRules({ traits: ['research'] });
    expect(geneTestFee(zebra, rules)).toBe(Math.round(zebra.cost * 0.1));
    expect(rules.geneTestMs).toBe(HOUR_MS / 2);
  });

  it('explorer: a trip starts with more fuel', () => {
    const trip = ok(zoo({ traits: ['explorer'] }), { type: 'startSafari', region: 'savanna' }).state.safari.trip;
    expect(trip?.fuel).toBe(12);
  });

  it('market: every shop earns longer, in whole cycles', () => {
    const rules = parkRules({ traits: ['market'] });
    for (const s of ALL_SHOPS) {
      expect(shopCapMs(s.id, rules) % s.periodMs, s.id).toBe(0);
      expect(shopCapMs(s.id, rules), s.id).toBeGreaterThanOrEqual(16 * HOUR_MS);
      expect(shopCapMs(s.id, rules), s.id).toBeLessThanOrEqual(18 * HOUR_MS);
    }
  });

  it('decorated: decorations attract a quarter more, habitats do not', () => {
    const at = (traits: TraitId[], i: number) => attractivenessOf(zoo({ traits }), zoo().objects[i] as DecorObj, T0).total;
    expect(at(['decorated'], 2)).toBeCloseTo(at([], 2) * 1.25);
    expect(at(['decorated'], 1)).toBeCloseTo(at([], 1));
  });

  it('scenic: a habitat beside a landscape feature attracts 30% more', () => {
    const s = zoo({ areas: ['brook'], traits: ['scenic'] });
    expect(attractivenessOf(s, { ...testHabitat(2, []), x: -3, y: 4 }, T0).landscape).toBeCloseTo(1.3);
  });
});

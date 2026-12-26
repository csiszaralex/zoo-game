import { describe, expect, it } from 'vitest';
import {
  ALL_HABITATS,
  ALL_SPECIES,
  EQUIPMENT_BONUS,
  EQUIPMENT_FAVOURITE_BONUS,
  EQUIPMENT_KINDS,
  EQUIPMENT_PAYBACK_HOURS,
  EQUIPMENT_UNLOCK_LEVEL,
  HOUR_MS,
  TICKET_PRICE,
  equipmentCost,
  getHabitat,
  getSpecies,
  resaleOf,
} from '../data';
import { applyCommand, type Command, type CommandResult } from './commands';
import { attractivenessOf, equipmentResale, habitatResale, pendingMainBuilding, visitorsPerHour } from './economy';
import { createNewGame } from './newGame';
import { testAnimal, testHabitat, testPath } from './testAnimal';
import type { GameState, HabitatObj } from './types';

const T0 = 1_000_000;
const H = 1;
const COINS = 100_000;
const COST = equipmentCost(getHabitat('meadow'), getSpecies('zebra'));

/** A connected meadow with two zebras (their favourite is the shelter), its path full of trash so none drops. */
function zoo(over: Partial<HabitatObj> = {}, state: Partial<GameState> = {}): GameState {
  const meadow = testHabitat(H, [testAnimal(2, 'zebra', 'f'), testAnimal(3, 'zebra', 'f')], { x: 7, y: 11, defId: 'meadow', ...over });
  return { ...createNewGame(T0, 'p1', 1), level: 90, coins: COINS, objects: [meadow, { ...testPath(10, 7, 13), trash: 3 }], nextId: 100, ...state };
}
const equip = (equipment: (typeof EQUIPMENT_KINDS)[number]): Command => ({ type: 'equip', habitatId: H, equipment });
const run = (s: GameState, cmd: Command, now = T0): GameState => {
  const r = applyCommand(s, cmd, now);
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const errorOf = (r: CommandResult) => (r.ok ? null : r.error);
const habitat = (s: GameState) => s.objects.find((o) => o.id === H) as HabitatObj;

describe('equip', () => {
  it('puts a piece into the habitat for its price', () => {
    const s = run(zoo(), equip('pool'));
    expect(habitat(s).equipment).toEqual({ kind: 'pool', cost: COST });
    expect(s.coins).toBe(COINS - COST);
  });

  it('raises the whole attractiveness, more with the favourite of the species', () => {
    const plain = attractivenessOf(zoo(), habitat(zoo()), T0).total;
    const withPiece = (kind: (typeof EQUIPMENT_KINDS)[number]) => {
      const s = run(zoo(), equip(kind));
      return attractivenessOf(s, habitat(s), T0).total;
    };
    expect(getSpecies('zebra').favourite).toBe('shelter');
    expect(withPiece('pool')).toBeCloseTo(plain * (1 + EQUIPMENT_BONUS));
    expect(withPiece('shelter')).toBeCloseTo(plain * (1 + EQUIPMENT_FAVOURITE_BONUS));
  });

  it('replacing a piece gives back the resale of what the old one cost', () => {
    const s = run(run(zoo(), equip('pool')), equip('shelter'));
    expect(habitat(s).equipment?.kind).toBe('shelter');
    expect(s.coins).toBe(COINS - 2 * COST + resaleOf(COST));
  });

  it('counts the resale of the old piece toward the price', () => {
    const s = zoo({ equipment: { kind: 'pool', cost: COST } }, { coins: COST - resaleOf(COST) });
    expect(run(s, equip('shelter')).coins).toBe(0);
    expect(errorOf(applyCommand({ ...s, coins: s.coins - 1 }, equip('shelter'), T0))).toBe('notEnoughCoins');
  });

  it('is refused below its level, in an empty habitat, for the piece already there and for an unknown habitat', () => {
    expect(errorOf(applyCommand(zoo({}, { level: EQUIPMENT_UNLOCK_LEVEL - 1 }), equip('pool'), T0))).toBe('locked');
    expect(applyCommand(zoo({}, { level: EQUIPMENT_UNLOCK_LEVEL }), equip('pool'), T0).ok).toBe(true);
    expect(errorOf(applyCommand(zoo({ animals: [] }), equip('pool'), T0))).toBe('notNeeded');
    expect(errorOf(applyCommand(run(zoo(), equip('pool')), equip('pool'), T0))).toBe('notNeeded');
    expect(errorOf(applyCommand(zoo(), { type: 'equip', habitatId: 99, equipment: 'pool' }, T0))).toBe('notFound');
  });

  it('pays the admissions before it at the visitors without it', () => {
    const at = T0 + 2 * HOUR_MS;
    const before = zoo();
    const after = run(before, equip('shelter'), at);
    expect(pendingMainBuilding(after, at)).toBe(pendingMainBuilding(before, at));
    const hour = visitorsPerHour(after, at) * TICKET_PRICE;
    expect(Math.abs(pendingMainBuilding(after, at + HOUR_MS) - pendingMainBuilding(after, at) - hour)).toBeLessThanOrEqual(1);
  });

  it('brings nothing in an empty habitat, and is sold with it and comes back with the undone sale', () => {
    const s = zoo({ animals: [], equipment: { kind: 'shelter', cost: COST } });
    expect(attractivenessOf(s, habitat(s), T0).equipment).toBe(1);
    expect(equipmentResale(habitat(s))).toBe(resaleOf(COST));
    const r = applyCommand(s, { type: 'sell', id: H }, T0);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.coins).toBe(COINS + habitatResale(habitat(s)));
    expect(habitatResale(habitat(s))).toBe(getHabitat('meadow').resale + resaleOf(COST));
    const sold = r.events.find((e) => e.type === 'sold')!;
    const back = run(r.state, { type: 'undoSale', sale: sold.sale });
    expect(habitat(back).equipment).toEqual({ kind: 'shelter', cost: COST });
    expect(back.coins).toBe(COINS);
  });
});

describe('equipment data', () => {
  it('every piece is the favourite of at least a fifth of the species', () => {
    for (const kind of EQUIPMENT_KINDS) {
      expect(ALL_SPECIES.filter((s) => s.favourite === kind).length, kind).toBeGreaterThanOrEqual(ALL_SPECIES.length / 5);
    }
  });

  it('a favourite pays its price back in about EQUIPMENT_PAYBACK_HOURS in any full habitat', () => {
    for (const h of ALL_HABITATS) {
      for (const s of ALL_SPECIES) {
        const anHour = (h.attractiveness + s.maxAdults * s.attractiveness) * EQUIPMENT_FAVOURITE_BONUS * TICKET_PRICE;
        expect(Math.abs(equipmentCost(h, s) / anHour - EQUIPMENT_PAYBACK_HOURS), `${h.id} ${s.id}`).toBeLessThan(1);
      }
    }
  });
});

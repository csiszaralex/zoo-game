import { describe, expect, it } from 'vitest';
import { ALL_HABITATS, ALL_SPECIES, HOME_BONUS, getHabitat } from '../data';
import { applyCommand } from './commands';
import { atHome, attractivenessOf, conversionCost, pendingMainBuilding } from './economy';
import { createNewGame } from './newGame';
import { testAnimal, testHabitat, testPath } from './testAnimal';
import type { GameState, HabitatObj } from './types';

const T0 = 1_000_000;
const pair = [testAnimal(2, 'zebra', 'f'), testAnimal(3, 'zebra', 'm')];
/** A habitat at the entrance path, on level 20 with plenty of coins. */
const zoo = (over: Partial<HabitatObj> = {}, state: Partial<GameState> = {}): GameState => ({
  ...createNewGame(T0, 'p', 1),
  level: 20,
  coins: 100_000,
  objects: [testHabitat(1, pair, { x: 7, y: 11, defId: 'arctic', ...over }), testPath(10, 7, 13)],
  nextId: 100,
  ...state,
});
const habitat = (s: GameState) => s.objects[0] as HabitatObj;
const convert = (s: GameState, to: string, habitatId = 1, at = T0) => applyCommand(s, { type: 'convertHabitat', habitatId, to }, at);

describe('living at home', () => {
  it('raises the whole attractiveness where the species is at home, and takes nothing away elsewhere', () => {
    const at = (defId: string) => attractivenessOf(zoo({ defId }), habitat(zoo({ defId })), T0);
    const home = at('savanna');
    expect(home.home).toBe(1 + HOME_BONUS);
    expect(home.total).toBeCloseTo((home.own + home.animals) * (1 + HOME_BONUS));
    expect(at('arctic')).toMatchObject({ home: 1, total: at('arctic').own + at('arctic').animals });
    expect(atHome(testHabitat(1, []))).toBe(false);
  });

  it("every species' own type is its best one among those open when it unlocks", () => {
    for (const s of ALL_SPECIES) {
      const animals = s.attractiveness * s.maxAdults;
      const home = (getHabitat(s.habitat).attractiveness + animals) * (1 + HOME_BONUS);
      const others = ALL_HABITATS.filter((h) => h.id !== s.habitat && h.unlockLevel <= s.unlockLevel);
      expect(home, s.id).toBeGreaterThan(Math.max(0, ...others.map((h) => h.attractiveness)) + animals);
    }
  });
});

describe('convertHabitat', () => {
  it('changes the type and keeps everything in the habitat, for the difference in price', () => {
    const s = zoo({ defId: 'savanna' });
    const r = convert(s, 'arctic');
    if (!r.ok) throw new Error(r.error);
    expect(habitat(r.state)).toEqual({ ...habitat(s), defId: 'arctic' });
    expect(r.state.coins).toBe(s.coins - (getHabitat('arctic').cost - getHabitat('savanna').cost));
  });

  it('is free toward a cheaper type, and pays nothing back', () => {
    const s = zoo();
    const r = convert(s, 'savanna');
    expect(r.ok && r.state.coins).toBe(s.coins);
    expect(conversionCost(habitat(s), getHabitat('savanna'))).toBe(0);
  });

  it('refuses what cannot be', () => {
    const error = (r: ReturnType<typeof convert>) => (r.ok ? null : r.error);
    expect(error(convert(zoo(), 'arctic'))).toBe('notNeeded');
    expect(error(convert(zoo(), 'moon'))).toBe('notFound');
    expect(error(convert(zoo(), 'savanna', 9))).toBe('notFound');
    expect(error(convert(zoo({ defId: 'savanna' }, { level: 5 }), 'arctic'))).toBe('locked');
    expect(error(convert(zoo({ defId: 'savanna' }, { coins: 100 }), 'arctic'))).toBe('notEnoughCoins');
  });

  it('banks the admissions so far at the old attractiveness', () => {
    const s = zoo();
    const later = T0 + 3_600_000;
    const r = convert(s, 'savanna', 1, later);
    if (!r.ok) throw new Error(r.error);
    expect(pendingMainBuilding(r.state, later)).toBe(pendingMainBuilding(s, later));
  });
});

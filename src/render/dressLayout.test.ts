import { describe, expect, it } from 'vitest';
import { ALL_DECORATIONS, HOLIDAY_IDS } from '../data';
import { holidayDress } from './dressLayout';
import { ENTRANCE_X, ROAD_HALF, parkingStalls } from './entranceLayout';
import { MAIN_BUILDING_STAGES } from './mainBuilding';
import { DECOR_PROPS } from './objectProps';
import { PROPS } from './props';
import { GRID_HALF } from './tiles';

describe('holidayDress', () => {
  it('wears the decorations of the holiday, and its garland across the road', () => {
    for (const id of HOLIDAY_IDS) {
      const own = ALL_DECORATIONS.filter((d) => d.holiday === id).map((d) => DECOR_PROPS[d.id]);
      const dress = holidayDress(id, 1);
      expect(new Set(dress.keys())).toEqual(new Set([...own, `garland-${id}`]));
      for (const kind of dress.keys()) expect(PROPS[kind], kind).toBeDefined();
      expect(dress.get(`garland-${id}`)![0]!.pos[0]).toBe(ENTRANCE_X);
    }
  });

  it('stands off the plot, the road and the parked cars, whatever the size of the main building', () => {
    for (const { level, yard } of MAIN_BUILDING_STAGES) {
      for (const [kind, pieces] of holidayDress('christmas', level)) {
        for (const { pos: [x, , z] } of pieces) {
          expect(z, kind).toBeGreaterThan(GRID_HALF);
          const garland = kind.startsWith('garland');
          expect(garland || Math.abs(x - ENTRANCE_X) > ROAD_HALF, kind).toBe(true);
          const reach = garland ? 0.85 : 0.3;
          for (const s of parkingStalls(yard)) {
            expect(Math.abs(s.x - x) > reach + 0.2 || Math.abs(s.z - z) > 0.4, `${kind} at level ${level}`).toBe(true);
          }
        }
      }
    }
  });
});

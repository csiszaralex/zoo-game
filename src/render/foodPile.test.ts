import { describe, expect, it } from 'vitest';
import { ALL_HABITATS, ALL_SPECIES, getSpecies } from '../data';
import { testAnimal, testHabitat } from '../game/testAnimal';
import { fenceHalfSize } from './fence';
import { FOOD_LOOKS, TRAY_RADIUS, eatingPlace, foodLeft, foodPieces, trayPlace } from './foodPile';
import { habitatWater } from './habitatProps';
import { MODELS } from './models';
import { PROPS } from './props';
import { alongView } from './view';
import { ANIMAL_FENCE_MARGIN, animalArea } from './wander';

const [HW, HD] = fenceHalfSize(2, 2);
const zebra = testAnimal(11, 'zebra', 'm');
const { feed: drain } = getSpecies('zebra').drainMs;

describe('trayPlace', () => {
  it('stands inside the band of the props, toward the camera and never on the water', () => {
    for (const { id: defId } of ALL_HABITATS) {
      for (let id = 1; id < 20; id++) {
        const { x, z } = trayPlace({ id, defId }, HW, HD);
        expect(Math.max(Math.abs(x), Math.abs(z)) + TRAY_RADIUS).toBeLessThanOrEqual(HW - ANIMAL_FENCE_MARGIN + 1e-9);
        expect(alongView(x, z)).toBeGreaterThan(0);
        const water = habitatWater(id, defId, HW, HD);
        const sides = (p: { x: number; z: number }) => [Math.sign(Math.round(p.x * 10)), Math.sign(Math.round(p.z * 10))].join();
        expect(water && sides(water), `${defId} ${id}`).not.toBe(sides({ x, z }));
      }
    }
  });
});

it('foodLeft goes down with the feed meter to nothing, and is null without animals', () => {
  const h = testHabitat(1, [zebra]);
  expect([0, 0.3, 0.5, 0.7, 0.9, 1].map((share) => foodLeft(h, share * drain))).toEqual([5, 4, 3, 2, 1, 0]);
  expect(foodLeft(testHabitat(1), 0)).toBeNull();
});

describe('foodPieces', () => {
  const pieces = (speciesId: string, left: number) => foodPieces([testHabitat(1, [testAnimal(11, speciesId, 'm')])], new Map([[1, left]]), 0, () => 1);
  const byFeed = (feed: string) => ALL_SPECIES.find((s) => s.feed === feed)!.id;

  it('lays one piece per step of the meter, the top one leaving first, and a heap that shrinks', () => {
    const count = (left: number) => [...pieces(byFeed('fish'), left).props.values()].flat().length;
    expect([0, 1, 4, 5].map(count)).toEqual([0, 1, 4, 5]);
    const top = [...pieces(byFeed('fish'), 5).props.values()].flat().at(-1)!;
    expect(top.pos[1]).toBeGreaterThan([...pieces(byFeed('fish'), 4).props.values()].flat()[0]!.pos[1]);
    expect(pieces('zebra', 5).heaps[0]!.share).toBe(1);
    expect(pieces('zebra', 2).heaps[0]!.share).toBeCloseTo(0.4);
  });

  it('an empty tray stays, and a habitat without animals has none', () => {
    const empty = pieces('zebra', 0);
    expect([empty.trays.length, empty.heaps.length]).toEqual([1, 0]);
    expect(foodPieces([testHabitat(1)], new Map(), 0, () => 1).trays).toEqual([]);
  });

  it('every food prop has a model', () => {
    const kinds = Object.values(FOOD_LOOKS).flatMap((l) => ('props' in l ? l.props : []));
    expect(kinds.filter((k) => !PROPS[k])).toEqual([]);
  });
});

describe('eatingPlace', () => {
  it('keeps every animal of a full habitat inside its area, looking at the tray, and small ones apart', () => {
    const tray = trayPlace({ id: 1, defId: 'savanna' }, HW, HD);
    for (const s of ALL_SPECIES) {
      const { length } = MODELS[s.model]!;
      const area = animalArea(HW, HD, length);
      const places = Array.from({ length: s.maxAdults }, (_, i) => eatingPlace(tray, i, s.maxAdults, length, area));
      for (const p of places) {
        expect(Math.abs(p.x), s.id).toBeLessThanOrEqual(area[0]);
        expect(Math.abs(p.z), s.id).toBeLessThanOrEqual(area[1]);
        const dist = Math.hypot(tray.x - p.x, tray.z - p.z);
        expect(p.x + Math.sin(p.look) * dist).toBeCloseTo(tray.x);
        expect(p.z + Math.cos(p.look) * dist).toBeCloseTo(tray.z);
      }
      expect(new Set(places.map((p) => `${p.x.toFixed(3)},${p.z.toFixed(3)}`)).size, s.id).toBeGreaterThan(length < 0.6 ? s.maxAdults - 1 : 1);
    }
  });
});

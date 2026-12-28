import { expect, it } from 'vitest';
import { ALL_HABITATS, getHabitat } from '../data';
import { testAnimal, testHabitat } from '../game/testAnimal';
import { conversionLoss } from './conversion';

const [cheap, dear] = [...ALL_HABITATS].sort((a, b) => a.cost - b.cost).filter((_, i, all) => i === 0 || i === all.length - 1) as [(typeof ALL_HABITATS)[number], (typeof ALL_HABITATS)[number]];

it('a cheaper type is free, but the way back costs the difference', () => {
  expect(conversionLoss(testHabitat(1, [], { defId: dear.id }), cheap)).toEqual({ back: dear.cost - cheap.cost, home: false });
  expect(conversionLoss(testHabitat(1, [], { defId: cheap.id }), dear)).toBe(null);
});

it('animals in their own type lose by any other', () => {
  const zebras = [testAnimal(11, 'zebra', 'm')];
  const other = ALL_HABITATS.find((d) => d.cost >= getHabitat('savanna').cost && d.id !== 'savanna');
  expect(other && conversionLoss(testHabitat(1, zebras, { defId: 'savanna' }), other)).toEqual({ back: 0, home: true });
});

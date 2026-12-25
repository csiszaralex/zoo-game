import { describe, expect, it } from 'vitest';
import { getGene } from '../data';
import { albumOf, newVariantOf, variantStep } from './album';
import { createNewGame } from './newGame';
import { SOLD_CUB, testAnimal, testHabitat } from './testAnimal';
import type { Animal, GameState } from './types';

const fox = (id: number, sex: 'm' | 'f', over: Partial<Animal> = {}): Animal => ({ ...testAnimal(id, 'fox', sex), ...over });
const zoo = (animals: Animal[], over: Partial<GameState> = {}): GameState => ({
  ...createNewGame(0, 'test', 1),
  level: 60,
  objects: [testHabitat(1, animals)],
  // Not the zoo's first pairing, which would succeed whatever the family tie.
  studbook: [SOLD_CUB],
  ...over,
});
const silver = getGene('silverFox');
const carrier = { genes: { silverFox: 1 as const }, geneTested: true };

describe('albumOf', () => {
  it('counts the animals the zoo had and bred, the sold ones too, and keeps the first of each variant', () => {
    const cub = fox(12, 'f', { motherId: 10, fatherId: 11, genes: { silverFox: 2 } });
    const later = fox(13, 'm', { motherId: 10, fatherId: 11, genes: { silverFox: 2 } });
    const album = albumOf(zoo([fox(10, 'f'), later], { studbook: [fox(11, 'm'), cub] }));
    expect(album.species.get('fox')).toMatchObject({ had: 4, born: 2, first: { id: 10 } });
    expect(album.variants.get('silverFox')?.id).toBe(12);
    expect(album.variants.has('crossFox')).toBe(false);
    expect(album.species.has('lion')).toBe(false);
  });
});

describe('newVariantOf', () => {
  const state = zoo([fox(10, 'f'), fox(12, 'f', { genes: { silverFox: 2 } }), fox(13, 'm', { genes: { silverFox: 2 } })]);

  it('names the variant of the first animal that shows it only', () => {
    expect(newVariantOf(state, 12)).toBe('silverFox');
    expect(newVariantOf(state, 13)).toBeNull();
    expect(newVariantOf(state, 10)).toBeNull();
    expect(newVariantOf(state, 99)).toBeNull();
  });
});

describe('variantStep', () => {
  it('waits for the level, then asks for an animal of the species', () => {
    expect(variantStep(zoo([], { level: 1 }), silver)).toMatchObject({ kind: 'locked' });
    expect(variantStep(zoo([]), silver)).toEqual({ kind: 'buy' });
  });

  it('asks for gene tests and does not give away an untested carrier', () => {
    const animals = [fox(10, 'f', { genes: { silverFox: 1 } }), fox(11, 'm', { geneTested: true })];
    expect(variantStep(zoo(animals), silver)).toEqual({ kind: 'test', untested: 1 });
    expect(variantStep(zoo([fox(11, 'm', { geneTested: true })]), silver)).toEqual({ kind: 'noCarrier' });
  });

  it('asks for a partner for a lone carrier', () => {
    expect(variantStep(zoo([fox(10, 'f', carrier), fox(11, 'm')]), silver)).toMatchObject({ kind: 'partner', carrier: { id: 10 }, sex: 'm' });
  });

  it('names two carriers, strangers before relatives', () => {
    const mother = fox(10, 'f', carrier);
    const son = fox(12, 'm', { ...carrier, motherId: 10, fatherId: 9 });
    const stranger = fox(14, 'm', carrier);
    expect(variantStep(zoo([mother, son, stranger]), silver)).toMatchObject({ kind: 'pair', male: { id: 14 }, female: { id: 10 } });
    expect(variantStep(zoo([mother, son]), silver)).toMatchObject({ kind: 'pair', male: { id: 12 } });
  });

  it('a dominant variant can come with any bought animal', () => {
    expect(variantStep(zoo([testAnimal(20, 'wolf', 'f')]), getGene('blackWolf'))).toEqual({ kind: 'lucky' });
  });
});

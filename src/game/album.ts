import { getSpecies, liveGenesOf, type GeneDef, type Sex } from '../data';
import { everyone } from './family';
import { variantOf } from './genetics';
import { pairChance } from './time';
import type { Animal, GameState } from './types';
import { allAnimals } from './zoo';

// The animal book (spec docs/superpowers/specs/2026-12-25-animal-book-design.md). Everything in it is read from the
// animals the zoo ever had (everyone), so a sold animal stays in it and nothing extra is saved.

/** What the book tells about each species the zoo ever had, by species id. */
export interface SpeciesRecord {
  /** The first animal of the species. */
  first: Animal;
  /** How many ever lived in the zoo, and how many of them were born there. */
  had: number;
  born: number;
}

export interface Album {
  species: ReadonlyMap<string, SpeciesRecord>;
  /** The first animal that showed each colour variant, by gene id. */
  variants: ReadonlyMap<string, Animal>;
}

export const albumOf = (state: GameState): Album => albumFrom(everyone(state));

function albumFrom(animals: readonly Animal[]): Album {
  const species = new Map<string, SpeciesRecord>();
  const variants = new Map<string, Animal>();
  for (const a of animals) {
    const record = species.get(a.speciesId) ?? { first: a, had: 0, born: 0 };
    species.set(a.speciesId, { ...record, had: record.had + 1, born: record.born + (a.motherId === null ? 0 : 1) });
    const variant = variantOf(a);
    if (variant && !variants.has(variant)) variants.set(variant, a);
  }
  return { species, variants };
}

/** The variant animal `id` shows when no animal of the zoo showed it before, else null. */
export function newVariantOf(state: GameState, id: number): string | null {
  const all = everyone(state);
  const animal = all.find((a) => a.id === id);
  const variant = animal ? variantOf(animal) : null;
  return variant !== null && !all.some((a) => a.id < id && variantOf(a) === variant) ? variant : null;
}

/** Whether the page of a species is finished: one was born in the zoo and every colour variant lived there. Its reward is the golden statue ('trophy'). */
export function pageDone(album: Album, speciesId: string): boolean {
  return (album.species.get(speciesId)?.born ?? 0) > 0 && liveGenesOf(speciesId).every((g) => album.variants.has(g.id));
}

/** The species whose page animal `id` finished by arriving, else null. */
export function finishedPage(state: GameState, id: number): string | null {
  const all = everyone(state);
  const speciesId = all.find((a) => a.id === id)?.speciesId;
  if (speciesId === undefined) return null;
  const done = (last: number) => pageDone(albumFrom(all.filter((a) => a.speciesId === speciesId && a.id <= last)), speciesId);
  return done(id) && !done(id - 1) ? speciesId : null;
}

/** What brings the player closer to a colour variant the zoo never had. */
export type VariantStep =
  | { kind: 'locked'; level: number }
  /** No animal of the species lives in the zoo. */
  | { kind: 'buy' }
  /** One copy of a dominant gene is enough, so a bought animal can already show it. */
  | { kind: 'lucky' }
  /** Two known carriers that can have a cub together. */
  | { kind: 'pair'; male: Animal; female: Animal }
  /** A known carrier without such a partner of sex `sex`. */
  | { kind: 'partner'; carrier: Animal; sex: Sex }
  /** No known carrier, and this many animals without a gene test. */
  | { kind: 'test'; untested: number }
  /** Every animal is tested and none is a carrier. */
  | { kind: 'noCarrier' };

/** The next step toward `gene`. It knows only what the player can: the genes of an animal without a gene test stay out of it. */
export function variantStep(state: GameState, gene: GeneDef): VariantStep {
  const { unlockLevel } = getSpecies(gene.speciesId);
  if (unlockLevel > state.level) return { kind: 'locked', level: unlockLevel };
  const animals = allAnimals(state).filter((a) => a.speciesId === gene.speciesId);
  if (animals.length === 0) return { kind: 'buy' };
  if (gene.dominant) return { kind: 'lucky' };
  const carriers = animals.filter((a) => a.geneTested && (a.genes[gene.id] ?? 0) > 0);
  const males = carriers.filter((a) => a.sex === 'm');
  const females = carriers.filter((a) => a.sex === 'f');
  const pairs = males.flatMap((male) => females.map((female) => ({ male, female, chance: pairChance(state, male.id, female.id) })));
  const best = pairs.reduce<(typeof pairs)[number] | null>((b, p) => (p.chance > (b?.chance ?? 0) ? p : b), null);
  if (best) return { kind: 'pair', male: best.male, female: best.female };
  const carrier = carriers[0];
  if (carrier) return { kind: 'partner', carrier, sex: carrier.sex === 'm' ? 'f' : 'm' };
  const untested = animals.filter((a) => !a.geneTested).length;
  return untested > 0 ? { kind: 'test', untested } : { kind: 'noCarrier' };
}

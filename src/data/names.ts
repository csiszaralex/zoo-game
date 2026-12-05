import { ALL_SPECIES } from './species';
import type { Sex } from './types';

/** Longest animal name, after trimming (renameAnimal refuses longer ones). */
export const MAX_NAME_LENGTH = 20;

/**
 * Animal names by habitat type id and sex. A species takes the list of its suggested habitat (SpeciesDef.habitat), so
 * a name fits where the species lives: Swahili on the savanna, Hungarian and Central European in the forest and the
 * meadow, Hindi and Malay in the jungle, Arabic in the desert, Inuit and Nordic in the arctic, Andean and Alpine on the
 * rocks, a mix in the swamp.
 */
export const NAMES: Readonly<Record<string, Readonly<Record<Sex, readonly string[]>>>> = {
  meadow: {
    m: ['Bodri', 'Csillag', 'Mázli', 'Pajkos', 'Bence', 'Lajcsi', 'Szellő', 'Morzsa', 'Tódor', 'Kende', 'Gombóc', 'Zsombor'],
    f: ['Bimbó', 'Liza', 'Rozi', 'Pötty', 'Zsuzsi', 'Málna', 'Csenge', 'Virág', 'Panni', 'Mókus', 'Boglárka', 'Lenke'],
  },
  savanna: {
    m: ['Jabari', 'Amani', 'Baraka', 'Juma', 'Kito', 'Tumaini', 'Simba', 'Jelani', 'Bakari', 'Faraji', 'Hodari', 'Zuberi'],
    f: ['Zuri', 'Imani', 'Nia', 'Asali', 'Malaika', 'Ayana', 'Neema', 'Kesi', 'Penda', 'Sauda', 'Tisa', 'Zawadi'],
  },
  rocky: {
    m: ['Inti', 'Kusi', 'Mayu', 'Tupac', 'Alpo', 'Gämsli', 'Sepp', 'Rocco', 'Urs', 'Wanka', 'Huaman', 'Toni'],
    f: ['Killa', 'Nina', 'Sisa', 'Wayra', 'Heidi', 'Alba', 'Coya', 'Paqari', 'Rosi', 'Vroni', 'Quilla', 'Sumaq'],
  },
  forest: {
    m: ['Barnus', 'Mackó', 'Csipet', 'Vadóc', 'Bükk', 'Moha', 'Kristóf', 'Fülöp', 'Tamás', 'Ravasz', 'Tölgy', 'Medárd'],
    f: ['Erdőke', 'Mókica', 'Hajnal', 'Fenyő', 'Bori', 'Cinke', 'Eszter', 'Lili', 'Ilka', 'Hanga', 'Áfonya', 'Szamóca'],
  },
  swamp: {
    m: ['Nádas', 'Bayou', 'Okavango', 'Lotus', 'Sobek', 'Kabir', 'Mangrov', 'Duma', 'Pongo', 'Rio', 'Tavi', 'Zeno'],
    f: ['Lótusz', 'Nala', 'Iris', 'Nilufar', 'Moana', 'Sáska', 'Ondina', 'Lila', 'Tika', 'Mira', 'Kamala', 'Vízirózsa'],
  },
  desert: {
    m: ['Karim', 'Omar', 'Tarik', 'Samir', 'Rashid', 'Zayd', 'Faris', 'Hakim', 'Nabil', 'Jamal', 'Sahir', 'Bilal'],
    f: ['Layla', 'Amira', 'Yasmin', 'Salma', 'Noor', 'Farida', 'Zahra', 'Rania', 'Dalia', 'Samira', 'Hana', 'Leena'],
  },
  jungle: {
    m: ['Raja', 'Arjun', 'Bayu', 'Ravi', 'Kiran', 'Hari', 'Adi', 'Dewa', 'Vikram', 'Surya', 'Budi', 'Indra'],
    f: ['Priya', 'Lestari', 'Ananya', 'Sari', 'Kavya', 'Dewi', 'Meera', 'Putri', 'Asha', 'Indah', 'Lakshmi', 'Mawar'],
  },
  arctic: {
    m: ['Nanuq', 'Sila', 'Aput', 'Tulok', 'Bjørn', 'Siku', 'Leif', 'Kunik', 'Olaf', 'Tornak', 'Erik', 'Ulf'],
    f: ['Aput', 'Nuka', 'Ivalu', 'Sila', 'Freya', 'Astrid', 'Pana', 'Inga', 'Kaja', 'Sigrid', 'Naja', 'Tuva'],
  },
};

/** The names an animal of `speciesId` and `sex` is named from: the list of the species' suggested habitat. */
export function namesFor(speciesId: string, sex: Sex): readonly string[] {
  const habitat = ALL_SPECIES.find((s) => s.id === speciesId)?.habitat;
  const list = habitat === undefined ? undefined : NAMES[habitat]?.[sex];
  if (!list) throw new Error(`No names for the habitat of species ${speciesId}`);
  return list;
}

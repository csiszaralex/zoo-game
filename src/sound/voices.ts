// The voices of the animals: heard when a habitat is cuddled, and higher when a cub is born (src/sound/sounds.ts).

/** The recorded voices, public/sounds/voice-<id>.mp3 (tools/sounds/import.ts). */
export const VOICES = ['bear', 'camel', 'donkey', 'elephant', 'goat', 'horse', 'lamb', 'lion', 'pig', 'purr', 'tiger', 'wolf'] as const;
export type Voice = (typeof VOICES)[number];

/**
 * Which voice each species has, and how fast it is played: faster is higher, for a smaller animal. A species without a
 * recording of its own borrows a relative's, or that of an animal with a similar calm sound (a snort, a purr).
 */
export const SPECIES_VOICE: Readonly<Record<string, { voice: Voice; rate: number }>> = {
  zebra: { voice: 'horse', rate: 1 },
  donkey: { voice: 'donkey', rate: 1 },
  alpaca: { voice: 'lamb', rate: 0.85 },
  raccoon: { voice: 'purr', rate: 1.2 },
  deer: { voice: 'lamb', rate: 0.75 },
  goat: { voice: 'goat', rate: 1 },
  fox: { voice: 'purr', rate: 1.1 },
  boar: { voice: 'pig', rate: 1 },
  wolf: { voice: 'wolf', rate: 1 },
  capybara: { voice: 'purr', rate: 0.9 },
  meerkat: { voice: 'purr', rate: 1.35 },
  red_panda: { voice: 'purr', rate: 1.15 },
  tortoise: { voice: 'purr', rate: 0.75 },
  hyena: { voice: 'wolf', rate: 1.2 },
  crocodile: { voice: 'tiger', rate: 0.75 },
  okapi: { voice: 'horse', rate: 0.95 },
  camel: { voice: 'camel', rate: 1 },
  reindeer: { voice: 'horse', rate: 1.05 },
  cheetah: { voice: 'tiger', rate: 1.25 },
  snow_leopard: { voice: 'tiger', rate: 1.15 },
  bison: { voice: 'horse', rate: 0.75 },
  brown_bear: { voice: 'bear', rate: 1 },
  hippo: { voice: 'horse', rate: 0.65 },
  leopard: { voice: 'tiger', rate: 1.1 },
  bactrian_camel: { voice: 'camel', rate: 0.9 },
  indian_rhino: { voice: 'horse', rate: 0.72 },
  polar_bear: { voice: 'bear', rate: 0.95 },
  rhino: { voice: 'horse', rate: 0.7 },
  tiger: { voice: 'tiger', rate: 1 },
  asian_elephant: { voice: 'elephant', rate: 1.05 },
  giraffe: { voice: 'horse', rate: 0.85 },
  panda: { voice: 'bear', rate: 1.15 },
  elephant: { voice: 'elephant', rate: 1 },
  lion: { voice: 'lion', rate: 1 },
  ibex: { voice: 'goat', rate: 0.85 },
  oryx: { voice: 'lamb', rate: 0.7 },
  flamingo: { voice: 'donkey', rate: 1.6 },
  moose: { voice: 'horse', rate: 0.68 },
  tapir: { voice: 'pig', rate: 1.2 },
  pygmy_hippo: { voice: 'pig', rate: 0.8 },
};

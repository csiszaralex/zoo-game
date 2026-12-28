import type { Command, GameEvent } from '../game';
import { SPECIES_VOICE, VOICES } from './voices';

// What sounds, and when (spec docs/superpowers/specs/2026-12-25-sound-design.md). The files are made by
// `pnpm import-sounds` (tools/sounds/import.ts) into public/sounds.

/** The short sounds, the more important first: of what happens at once only the first one here is heard. */
export const EFFECTS = ['levelUp', 'goal', 'born', 'error', 'build', 'coin', 'clean', 'feed', 'water', 'groom', 'cuddle', 'click'] as const;
export type Effect = (typeof EFFECTS)[number];

/** These two are the voice of the animal's species; every other effect has a file of its own name. */
export type VoicedEffect = 'born' | 'cuddle';
/** A sound to play: an effect, or an animal's voice. */
export type Cue = { effect: Exclude<Effect, VoicedEffect> } | { effect: VoicedEffect; speciesId: string };

/** The files of the short sounds, without the .mp3. */
export const SOUND_FILES: readonly string[] = [
  ...EFFECTS.filter((id) => id !== 'born' && id !== 'cuddle'),
  ...VOICES.map((v) => `voice-${v}`),
];

/** A cub's voice is this much faster, so higher, than its parents'. */
const CUB_RATE = 1.4;

/** The file of a cue and how fast to play it. */
export function fileOf(cue: Cue): { file: string; rate: number } | null {
  if (!('speciesId' in cue)) return { file: cue.effect, rate: 1 };
  const own = SPECIES_VOICE[cue.speciesId];
  return own ? { file: `voice-${own.voice}`, rate: own.rate * (cue.effect === 'born' ? CUB_RATE : 1) } : null;
}

/** The same effect is not started again within this time (ms), so a sweep over a full zoo does not rattle; voices are longer. */
export const sameSoundGapMs = (effect: Effect): number => (effect === 'cuddle' || effect === 'born' ? 700 : 140);

/**
 * The park's ambience repeats this part of its file (s). The file goes on past the end with its own beginning
 * (tools/sounds/import.ts), so the silence an mp3 decoder may add at the edges never falls into the loop.
 */
export const AMBIENCE_LOOP = { start: 0.5, end: 64.5 } as const;

/** What turning over a safari card sounds like, by what it hides. */
const SAFARI_EFFECT = { animal: 'goal', coins: 'coin', feed: 'coin', flat: 'error', tracks: 'groom', nothing: 'click' } as const;

/** The sound of a game event, or null for one that is only seen. `speciesIn` tells the species of a habitat. */
export function cueOf(e: GameEvent, speciesIn: (habitatId: number) => string | null): Cue | null {
  switch (e.type) {
    case 'levelUp':
      return { effect: 'levelUp' };
    case 'goalDone':
    case 'areaBought':
    case 'firstStep':
    case 'careBonus':
    case 'grownUp':
    case 'geneTested':
      return { effect: 'goal' };
    case 'born':
      return { effect: 'born', speciesId: e.speciesId };
    case 'xpGained': {
      if (e.care !== 'cuddle') return { effect: e.care };
      const speciesId = speciesIn(e.habitatId);
      return speciesId === null ? null : { effect: 'cuddle', speciesId };
    }
    case 'collected':
    case 'sold':
    case 'stockBought':
    case 'stockFilled':
    case 'animalBought':
      return { effect: 'coin' };
    case 'cleaned':
      return { effect: 'clean' };
    case 'safariCard':
      return { effect: SAFARI_EFFECT[e.found] };
    // Not a reward and nobody's mistake: its toast is enough.
    case 'pairingFailed':
      return null;
  }
}

/** The sound of a command that succeeded, for what no event tells: something was put down on the map. */
export const cueOfCommand = (cmd: Command): Cue | null =>
  cmd.type === 'place' || cmd.type === 'move' || cmd.type === 'buyCentreSlot' || cmd.type === 'equip' || cmd.type === 'convertHabitat' ? { effect: 'build' } : null;

/** The one sound to play for what happened at once: the most important (EFFECTS), or null without any. */
export function mostImportant(cues: readonly Cue[]): Cue | null {
  for (const id of EFFECTS) {
    const cue = cues.find((c) => c.effect === id);
    if (cue) return cue;
  }
  return null;
}

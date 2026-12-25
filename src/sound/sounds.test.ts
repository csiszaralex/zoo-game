import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALL_SPECIES, type CareType } from '../data';
import type { GameEvent } from '../game';
import { DEFAULT_SOUND, gainOf, parseSound } from './settings';
import { SOUND_FILES, cueOf, fileOf, mostImportant } from './sounds';
import { SPECIES_VOICE } from './voices';

describe('sounds', () => {
  const zebras = () => 'zebra';

  it('a care has its own sound, cuddling the voice of the species, a failed pairing none', () => {
    const care = (c: CareType): GameEvent => ({ type: 'xpGained', amount: 1, habitatId: 1, care: c });
    expect(cueOf(care('water'), zebras)).toEqual({ effect: 'water' });
    expect(cueOf(care('cuddle'), zebras)).toEqual({ effect: 'cuddle', speciesId: 'zebra' });
    expect(cueOf(care('cuddle'), () => null)).toBeNull();
    expect(cueOf({ type: 'pairingFailed', habitatId: 1 }, zebras)).toBeNull();
  });

  it('a cub has the voice of its species, only higher', () => {
    const cuddled = fileOf({ effect: 'cuddle', speciesId: 'elephant' });
    const born = fileOf({ effect: 'born', speciesId: 'elephant' });
    expect(born?.file).toBe(cuddled?.file);
    expect(born!.rate).toBeGreaterThan(cuddled!.rate);
  });

  it('every species has a voice', () => {
    expect(ALL_SPECIES.filter((s) => !SPECIES_VOICE[s.id]).map((s) => s.id)).toEqual([]);
  });

  it('of what happens at once the most important is heard: the level-up, not the click and the care that brought it', () => {
    expect(mostImportant([{ effect: 'click' }, { effect: 'feed' }, { effect: 'levelUp' }, { effect: 'goal' }])).toEqual({ effect: 'levelUp' });
    expect(mostImportant([])).toBeNull();
  });

  it('every sound has its file, and the licence list names it', () => {
    const licences = readFileSync('public/sounds/LICENSES.md', 'utf8');
    for (const id of [...SOUND_FILES, 'ambience']) {
      expect(existsSync(`public/sounds/${id}.mp3`), id).toBe(true);
      expect(licences, id).toContain(`\`${id}.mp3\``);
    }
  });
});

describe('sound settings', () => {
  it('reads back what was stored', () => {
    const mine = { ambience: 0, effects: 1, muted: true };
    expect(parseSound(JSON.stringify(mine))).toEqual(mine);
  });

  it('falls back to the defaults for anything missing or wrong', () => {
    for (const text of [null, '', '{', '3', '[]']) expect(parseSound(text)).toEqual(DEFAULT_SOUND);
    expect(parseSound('{"ambience":2,"effects":"x","muted":1}')).toEqual(DEFAULT_SOUND);
  });

  it('silences at zero and leaves full volume as it is', () => {
    expect([gainOf(0), gainOf(1)]).toEqual([0, 1]);
  });
});

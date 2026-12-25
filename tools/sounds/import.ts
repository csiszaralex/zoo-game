import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { AMBIENCE_LOOP, SOUND_FILES } from '../../src/sound/sounds';

// Makes public/sounds/<id>.mp3 from the downloaded sources in the gitignored model-trial/assets (where each is from:
// public/sounds/LICENSES.md). Needs ffmpeg on the PATH. Run: pnpm import-sounds
// Another sound for something: change its line here and in LICENSES.md, and run it again.

const INTERFACE = 'model-trial/assets/interface-sounds/files/Audio';
const RPG = 'model-trial/assets/rpg-sounds/files/OGG';
const USC = 'model-trial/assets/usc-sounds';

/** A piece of a source file, from `from` for `length` seconds (all of it without), and a second one mixed under it. */
interface Piece {
  file: string;
  from?: number;
  length?: number;
  /** How much louder or quieter than the rest it should be (dB). */
  db?: number;
  under?: { file: string; from: number; db: number };
}

const SOURCES: Readonly<Record<string, Piece>> = {
  click: { file: `${INTERFACE}/click_001.ogg`, db: -6 },
  coin: { file: `${RPG}/handleCoins2.ogg` },
  feed: { file: `${USC}/R15-28-Chewing Sounds.mp3`, from: 2, length: 1.6, under: { file: `${USC}/R18-06-Straw or Brush Rattles and Crackles.mp3`, from: 2, db: -4 } },
  water: { file: `${USC}/R01-18-Animal Drinks Dripping Water Close Up.mp3`, from: 10, length: 1.7 },
  groom: { file: `${USC}/R18-36-Scrub with Stiff Brush.mp3`, from: 6, length: 1.3, db: -3 },
  clean: { file: `${RPG}/bookFlip2.ogg` },
  build: { file: `${RPG}/bookPlace2.ogg` },
  goal: { file: `${INTERFACE}/confirmation_002.ogg` },
  levelUp: { file: `${INTERFACE}/confirmation_004.ogg`, db: 2 },
  error: { file: `${INTERFACE}/error_008.ogg`, db: -3 },
  'voice-bear': { file: `${USC}/R19-13-Bear Roaring.mp3`, from: 6.9, length: 2, db: -2 },
  'voice-camel': { file: `${USC}/G12-05-Camel Grunt.mp3`, from: 13, length: 1.8 },
  'voice-donkey': { file: `${USC}/ANMLFarm_Donkey braying_CS_USC.mp3`, from: 0, length: 2.6, db: -2 },
  'voice-elephant': { file: `${USC}/G12-17-Elephant Trumpeting.mp3`, from: 3.62, length: 2.3, db: -2 },
  'voice-goat': { file: `${USC}/ANMLFarm_Goat calls_CS_USC.mp3`, from: 10.88, length: 0.9 },
  'voice-horse': { file: `${USC}/R13-04-Horse Snort.mp3`, from: 5.9, length: 0.7 },
  'voice-lamb': { file: `${USC}/R01-31-Lamb Bleating.mp3`, from: 1.9, length: 0.75 },
  'voice-lion': { file: `${USC}/ANMLWcat_Lion roars & snarls 1_CS_USC.mp3`, from: 0, length: 2.4, db: -2 },
  'voice-pig': { file: `${USC}/R01-70-Adult Pigs Grunting.mp3`, from: 5.35, length: 0.75 },
  'voice-purr': { file: `${USC}/ANMLCat_Cat Purring, Looped_Nicholas Judy_TDC.mp3`, from: 1, length: 1.8, db: -2 },
  'voice-tiger': { file: `${USC}/G12-45-Tiger Hiss and Growl.mp3`, from: 1.35, length: 1.5, db: -2 },
  'voice-wolf': { file: `${USC}/ANMLWdog_Wolf howls with reverb_CS_USC.mp3`, from: 1.28, length: 2.5, db: -3 },
};

/**
 * What the ambience is mixed from, at which loudness (dBFS, RMS). A bed goes on all the time; an accent is heard once,
 * at `at` seconds in the loop, faded in and out.
 */
const BEDS = [
  { file: `${USC}/R04-44-Birds in Zoo.mp3`, db: -27 },
  { file: `${USC}/CRWDMisc_Large walla at outdoor picnic event_CS_USC.mp3`, db: -33 },
  { file: `${USC}/R08-12-Kids Playing Outside.mp3`, db: -36 },
];
const ACCENTS = [
  { file: `${USC}/R01-61-Exotic Birds and Monkeys.mp3`, from: 12, length: 8, at: 10, db: -32 },
  { file: `${USC}/ANMLWcat_Lion in the distance; jungle ambience_CS_USC.mp3`, from: 19, length: 6, at: 38, db: -30 },
];

const RATE = 44_100;
/** Every short sound's loudest WINDOW_S gets this level, so none stands out (dBFS, RMS). */
const EFFECT_DB = -20;
const WINDOW_S = 0.05;
/** No sample goes above this. */
const PEAK = 0.9;

/** The old tape recordings: rumble and hiss taken down. */
const TAPE = 'highpass=f=90,afftdn=nr=12';
/** Evens out a bed, so no single shout or bird stands out of it. */
const EVEN = 'dynaudnorm=f=700:g=11:m=5';
/** Fades at the ends of a cut piece (s). */
const IN_S = 0.02;
const OUT_S = 0.3;
/** Two pieces of ambience overlap this long, one fading into the other (s). */
const FADE_S = 4;
const ACCENT_FADE_S = 1.5;

function decode(file: string, filter = 'anull'): Float32Array {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-af', filter, '-f', 'f32le', '-ac', '1', '-ar', `${RATE}`, '-'], { maxBuffer: 2 ** 28 });
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
}

/** `length` seconds of `pcm` from `from`, faded at both ends. */
function cut(pcm: Float32Array, from: number, length: number, fadeIn: number, fadeOut: number): Float32Array {
  const piece = pcm.slice(Math.round(from * RATE), Math.round((from + length) * RATE));
  return piece.map((v, i) => v * Math.min(1, i / (fadeIn * RATE), (piece.length - i) / (fadeOut * RATE)));
}

function encode(id: string, pcm: Float32Array, bitrate: string): void {
  const out = `public/sounds/${id}.mp3`;
  const input = Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', `${RATE}`, '-i', '-', '-map_metadata', '-1', '-b:a', bitrate, out], { input });
  console.log(`${out}: ${(pcm.length / RATE).toFixed(2)} s, ${(statSync(out).size / 1024).toFixed(0)} KB`);
}

const rms = (pcm: Float32Array) => Math.sqrt(pcm.reduce((sum, v) => sum + v * v, 0) / pcm.length);

/** `pcm` with its `level` brought to `db`, as far as PEAK allows. */
function levelled(pcm: Float32Array, level: number, db: number): Float32Array {
  const peak = pcm.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
  const gain = Math.min(10 ** (db / 20) / level, PEAK / peak);
  return pcm.map((v) => v * gain);
}

/** The loudness of the loudest WINDOW_S of `pcm`. */
function loudest(pcm: Float32Array): number {
  const size = Math.min(pcm.length, Math.round(WINDOW_S * RATE));
  let max = 0;
  for (let i = 0; i + size <= pcm.length; i += Math.ceil(size / 4)) max = Math.max(max, rms(pcm.subarray(i, i + size)));
  return max;
}

/** Adds `piece` to `into` from sample `at` on. */
function mix(into: Float32Array, piece: Float32Array, at: number): void {
  for (let i = 0; i < piece.length && at + i < into.length; i++) into[at + i]! += piece[i]!;
}

/** `pcm` going on for `length` samples: its beginning fades into its end as often as needed (equal power). */
function goOn(pcm: Float32Array, length: number): Float32Array {
  const out = new Float32Array(length);
  const fade = FADE_S * RATE;
  for (let at = 0; at < length; at += pcm.length - fade) {
    const first = at === 0;
    mix(out, pcm.map((v, i) => v * Math.sin((Math.PI / 2) * Math.min(1, first ? 1 : i / fade, (pcm.length - i) / fade))), at);
  }
  return out;
}

const missing = SOUND_FILES.filter((id) => !SOURCES[id]);
if (missing.length > 0) throw new Error(`No source for ${missing.join(', ')}`);
for (const [id, { file, from, length, db = 0, under }] of Object.entries(SOURCES)) {
  const tape = file.startsWith(USC);
  let pcm = decode(file, tape ? TAPE : undefined);
  if (from !== undefined && length !== undefined) pcm = cut(pcm, from, length, IN_S, OUT_S);
  pcm = levelled(pcm, loudest(pcm), EFFECT_DB);
  if (under && length !== undefined) {
    const second = cut(decode(under.file, TAPE), under.from, length, IN_S, OUT_S);
    mix(pcm, levelled(second, loudest(second), EFFECT_DB + under.db), 0);
  }
  encode(id, levelled(pcm, loudest(pcm), EFFECT_DB + db), '96k');
}

const loop = (AMBIENCE_LOOP.end - AMBIENCE_LOOP.start) * RATE;
const fade = FADE_S * RATE;
const ambience = new Float32Array(loop);
for (const { file, db } of BEDS) {
  // Without the first and last second, where the recordings start and fade.
  const whole = decode(file, `${TAPE},${EVEN}`).slice(RATE, -RATE);
  const bed = goOn(whole, loop + fade);
  // Its end fades into its beginning, so the loop has no seam.
  for (let i = 0; i < fade; i++) {
    const angle = ((i / fade) * Math.PI) / 2;
    bed[i] = bed[i]! * Math.sin(angle) + bed[loop + i]! * Math.cos(angle);
  }
  const part = bed.subarray(0, loop);
  mix(ambience, levelled(part, rms(part), db), 0);
}
for (const { file, from, length, at, db } of ACCENTS) {
  const piece = cut(decode(file, TAPE), from, length, ACCENT_FADE_S, ACCENT_FADE_S);
  mix(ambience, levelled(piece, rms(piece), db), at * RATE);
}
// Its beginning once more after the end, for the loop points in AMBIENCE_LOOP.
const padded = new Float32Array(loop + 2 * AMBIENCE_LOOP.start * RATE);
padded.set(ambience);
padded.set(ambience.subarray(0, padded.length - loop), loop);
encode('ambience', padded, '80k');

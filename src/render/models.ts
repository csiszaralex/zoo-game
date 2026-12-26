import type { TemperName } from './temper';

export interface ModelDef {
  url: string;
  /** Nose-to-tail length in world units (1 tile = 1 unit) the model is scaled to. */
  length: number;
  /** Uniform scale that brings the model to `length`. */
  scale: number;
  /** Lowest y of the walking model in glTF units; the model is lifted by it so the feet stand at y = 0. */
  rawFloorY: number;
  /** Walking speed in world units (tiles) per second. */
  walkSpeed: number;
  clips: { idle: string; walk: string; eat: string };
  /** The animation clip set the model was animated with (CLIP_SETS); tools/models/source.ts reads its source file. */
  clipSet: ClipSetName;
  /** The temperament profile (TEMPERS in temper.ts): how long it idles and eats, and how fast it walks. */
  temper: TemperName;
}

/** About how tall an animal is in world units: its models have their origin at half height. */
export const modelHeight = (def: ModelDef): number => -2 * def.rawFloorY * def.scale;

export type ClipSetName = 'dog' | 'cat' | 'horse' | 'deer' | 'cattle' | 'wolf' | 'bird';

/** Largest edge (px) of a model's base-color texture; tools/models/import.ts scales larger ones down to it. */
export const MODEL_TEXTURE_PX = 1024;

/**
 * The clip names of each Meshy quadruped preset set (docs/art/animal-models.md, "Fajonkénti mozgás"; the presets
 * themselves are in tools/meshy/meshy.ts). `bird` is not one of them: the flamingo has clips for people on two legs, and its
 * eating is cut out of one of them (tools/models/flamingo.ts).
 */
export const CLIP_SETS: Record<ClipSetName, ModelDef['clips']> = {
  dog: { walk: 'dog_walk', idle: 'dog_dog_squat', eat: 'dog_eat' },
  cat: { walk: 'leopard_walk_fight_forward', idle: 'leopard_idle', eat: 'dog_eat' },
  horse: { walk: 'horse_Walk', idle: 'horse_Idle', eat: 'fawn_idle01' },
  deer: { walk: 'deer_walk', idle: 'deer_idle', eat: 'fawn_idle01' },
  cattle: { walk: 'cattle_Fwalk', idle: 'cattle_idle', eat: 'fawn_idle01' },
  wolf: { walk: 'wolf_walk_fight_forward', idle: 'wolf_idle', eat: 'dog_eat' },
  bird: { walk: 'Walking', idle: 'Short_Breathe_and_Look_Around', eat: 'peck' },
};

/**
 * Playback rate of each set's walk clip at the model's walkSpeed. walkSpeed was tuned by eye on the dog clip; the
 * other quadruped sets' walk clips last 1.2-1.6 s instead of 0.67 s and move the feet slower, so without the rate the body
 * outruns the feet. Measured with tools/models/stroke.ts (each set's walkSpeed / foot stroke speed over the dog
 * clip models' median), to the nearest 0.05.
 */
export const WALK_CLIP_RATE: Record<ClipSetName, number> = {
  dog: 1,
  cat: 2.4,
  horse: 1.85,
  deer: 2.75,
  cattle: 2,
  wolf: 1.8,
  bird: 0.8,
};

/**
 * `rawLength` (nose-to-tail extent along z) and `rawFloorY` (lowest y while walking) are in glTF units, as
 * `pnpm import-model <id>` prints them (tools/models/import.ts, measure). The Meshy models face +Z.
 * `length` is chosen so the larger of the drawn length and height follows the species' real size (giraffe and
 * elephant largest), compressed so the elephant still has room to walk in a 2x2 habitat (animalArea). The walk
 * speed is about two thirds of the length per second, so the shared walk clip covers ground without sliding.
 */
function model(
  url: string,
  rawLength: number,
  rawFloorY: number,
  length: number,
  walkSpeed: number,
  opts: { clipSet?: ClipSetName; clips?: ModelDef['clips']; temper?: TemperName } = {},
): ModelDef {
  const clipSet = opts.clipSet ?? 'dog';
  return {
    url,
    length,
    scale: length / rawLength,
    rawFloorY,
    walkSpeed,
    clips: opts.clips ?? CLIP_SETS[clipSet],
    clipSet,
    temper: opts.temper ?? 'default',
  };
}

/**
 * Key = SpeciesDef.model. Clip names are checked against the files in models.test.ts, which also checks that the keys
 * are exactly the species outside PENDING_MODELS (src/data/models.ts, the home of "which species have a model").
 */
export const MODELS: Record<string, ModelDef> = {
  zebra: model('/models/zebra.glb', 1.898, -0.957, 0.9, 0.6, { clipSet: 'horse' }),
  donkey: model('/models/donkey.glb', 1.802, -1.021, 0.8, 0.55, { clipSet: 'horse' }),
  alpaca: model('/models/alpaca.glb', 1.568, -0.973, 0.65, 0.45),
  raccoon: model('/models/raccoon.glb', 1.896, -0.504, 0.45, 0.3, { temper: 'alert' }),
  deer: model('/models/deer.glb', 1.54, -0.926, 0.7, 0.45, { clipSet: 'deer', temper: 'alert' }),
  goat: model('/models/goat.glb', 1.859, -0.925, 0.65, 0.45),
  fox: model('/models/fox.glb', 1.898, -0.823, 0.5, 0.4, { clipSet: 'wolf', temper: 'alert' }),
  boar: model('/models/boar.glb', 1.894, -0.637, 0.7, 0.45),
  wolf: model('/models/wolf.glb', 1.894, -0.665, 0.7, 0.5, { clipSet: 'wolf' }),
  capybara: model('/models/capybara.glb', 1.898, -0.806, 0.6, 0.4),
  red_panda: model('/models/red_panda.glb', 1.899, -0.468, 0.5, 0.35, { temper: 'alert' }),
  // Short legs: a shorter stride than the two-thirds rule assumes.
  crocodile: model('/models/crocodile.glb', 1.898, -0.361, 1.1, 0.5),
  okapi: model('/models/okapi.glb', 1.899, -0.895, 1, 0.65),
  camel: model('/models/camel.glb', 1.897, -0.723, 1.15, 0.75),
  cheetah: model('/models/cheetah.glb', 1.9, -0.705, 0.8, 0.55, { clipSet: 'cat', temper: 'prowl' }),
  // The long tail curls sideways (along x), so the z extent is the body alone.
  snow_leopard: model('/models/snow_leopard.glb', 1.304, -0.686, 0.6, 0.4, { temper: 'prowl' }),
  brown_bear: model('/models/brown_bear.glb', 1.898, -0.71, 0.95, 0.65, { temper: 'calm' }),
  hippo: model('/models/hippo.glb', 1.898, -0.714, 1.05, 0.7, { temper: 'calm' }),
  bactrian_camel: model('/models/bactrian_camel.glb', 1.897, -0.779, 1.15, 0.75),
  indian_rhino: model('/models/indian_rhino.glb', 1.898, -0.606, 1.15, 0.75, { temper: 'calm' }),
  polar_bear: model('/models/polar_bear.glb', 1.9, -0.747, 1, 0.65, { temper: 'calm' }),
  tiger: model('/models/tiger.glb', 1.898, -0.711, 1, 0.65, { clipSet: 'cat', temper: 'prowl' }),
  asian_elephant: model('/models/asian_elephant.glb', 1.899, -0.629, 1.35, 0.9, { temper: 'calm' }),
  giraffe: model('/models/giraffe.glb', 1.39, -0.976, 1.25, 0.85),
  panda: model('/models/panda.glb', 1.897, -0.73, 0.85, 0.55, { temper: 'calm' }),
  elephant: model('/models/elephant.glb', 1.901, -0.688, 1.5, 1, { temper: 'calm' }),
  rhino: model('/models/rhino.glb', 1.898, -0.635, 1.15, 0.75, { temper: 'calm' }),
  bison: model('/models/bison.glb', 1.901, -0.771, 1.1, 0.75, { clipSet: 'cattle', temper: 'calm' }),
  reindeer: model('/models/reindeer.glb', 1.528, -0.964, 0.75, 0.5, { clipSet: 'deer', temper: 'alert' }),
  leopard: model('/models/leopard.glb', 1.898, -0.723, 0.75, 0.5, { clipSet: 'cat', temper: 'prowl' }),
  hyena: model('/models/hyena.glb', 1.899, -0.685, 0.7, 0.5, { clipSet: 'wolf' }),
  meerkat: model('/models/meerkat.glb', 1.901, -0.718, 0.35, 0.25, { temper: 'alert' }),
  // Short legs under a heavy shell: a slow, short stride.
  tortoise: model('/models/tortoise.glb', 1.899, -0.506, 0.6, 0.25, { temper: 'calm' }),
  // Made by hand in the Meshy web app, with its own eating clip.
  lion: model('/models/lion.glb', 1.899, -0.697, 1, 0.65, { clips: { ...CLIP_SETS.dog, eat: 'dog_chigouliang' }, temper: 'prowl' }),
  ibex: model('/models/ibex.glb', 1.794, -0.922, 0.75, 0.5),
  oryx: model('/models/oryx.glb', 1.793, -0.99, 0.8, 0.55),
  flamingo: model('/models/flamingo.glb', 1.205, -0.801, 0.6, 0.35, { clipSet: 'bird' }),
  moose: model('/models/moose.glb', 1.903, -0.975, 1.2, 0.8, { temper: 'calm' }),
  tapir: model('/models/tapir.glb', 1.9, -0.579, 0.9, 0.6),
  pygmy_hippo: model('/models/pygmy_hippo.glb', 1.9, -0.616, 0.75, 0.45, { temper: 'calm' }),
};

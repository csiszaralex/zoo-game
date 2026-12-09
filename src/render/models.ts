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
}

/** Largest edge (px) of a model's base-color texture; tools/models/import.ts scales larger ones down to it. */
export const MODEL_TEXTURE_PX = 1024;

/** The Meshy quadruped presets Dog-Walk, Dog-Idle02 and Dog-Eat (tools/meshy/meshy.ts, ACTIONS). */
export const MESHY_DOG_CLIPS: ModelDef['clips'] = { idle: 'dog_dog_squat', walk: 'dog_walk', eat: 'dog_eat' };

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
  clips: ModelDef['clips'] = MESHY_DOG_CLIPS,
): ModelDef {
  return { url, length, scale: length / rawLength, rawFloorY, walkSpeed, clips };
}

/**
 * Key = SpeciesDef.model. Clip names are checked against the files in models.test.ts, which also checks that the keys
 * are exactly the species outside PENDING_MODELS (src/data/models.ts, the home of "which species have a model").
 */
export const MODELS: Record<string, ModelDef> = {
  zebra: model('/models/zebra.glb', 1.898, -0.912, 0.9, 0.6),
  donkey: model('/models/donkey.glb', 1.802, -0.962, 0.8, 0.55),
  alpaca: model('/models/alpaca.glb', 1.568, -0.973, 0.65, 0.45),
  raccoon: model('/models/raccoon.glb', 1.896, -0.504, 0.45, 0.3),
  deer: model('/models/deer.glb', 1.54, -0.942, 0.7, 0.45),
  goat: model('/models/goat.glb', 1.859, -0.925, 0.65, 0.45),
  fox: model('/models/fox.glb', 1.898, -0.67, 0.5, 0.4),
  boar: model('/models/boar.glb', 1.894, -0.637, 0.7, 0.45),
  wolf: model('/models/wolf.glb', 1.894, -0.671, 0.7, 0.5),
  capybara: model('/models/capybara.glb', 1.898, -0.806, 0.6, 0.4),
  red_panda: model('/models/red_panda.glb', 1.899, -0.468, 0.5, 0.35),
  // Short legs: a shorter stride than the two-thirds rule assumes.
  crocodile: model('/models/crocodile.glb', 1.898, -0.361, 1.1, 0.5),
  okapi: model('/models/okapi.glb', 1.899, -0.895, 1, 0.65),
  camel: model('/models/camel.glb', 1.897, -0.723, 1.15, 0.75),
  cheetah: model('/models/cheetah.glb', 1.9, -0.668, 0.8, 0.55),
  // The long tail curls sideways (along x), so the z extent is the body alone.
  snow_leopard: model('/models/snow_leopard.glb', 1.304, -0.686, 0.6, 0.4),
  brown_bear: model('/models/brown_bear.glb', 1.898, -0.71, 0.95, 0.65),
  hippo: model('/models/hippo.glb', 1.898, -0.714, 1.05, 0.7),
  bactrian_camel: model('/models/bactrian_camel.glb', 1.897, -0.779, 1.15, 0.75),
  indian_rhino: model('/models/indian_rhino.glb', 1.898, -0.606, 1.15, 0.75),
  polar_bear: model('/models/polar_bear.glb', 1.9, -0.747, 1, 0.65),
  tiger: model('/models/tiger.glb', 1.898, -0.691, 1, 0.65),
  asian_elephant: model('/models/asian_elephant.glb', 1.899, -0.629, 1.35, 0.9),
  giraffe: model('/models/giraffe.glb', 1.39, -0.976, 1.25, 0.85),
  panda: model('/models/panda.glb', 1.897, -0.73, 0.85, 0.55),
  elephant: model('/models/elephant.glb', 1.901, -0.688, 1.5, 1),
  rhino: model('/models/rhino.glb', 1.898, -0.635, 1.15, 0.75),
  bison: model('/models/bison.glb', 1.901, -0.726, 1.1, 0.75),
  reindeer: model('/models/reindeer.glb', 1.528, -0.961, 0.75, 0.5),
  leopard: model('/models/leopard.glb', 1.898, -0.654, 0.75, 0.5),
  hyena: model('/models/hyena.glb', 1.899, -0.645, 0.7, 0.5),
  meerkat: model('/models/meerkat.glb', 1.901, -0.718, 0.35, 0.25),
  // Short legs under a heavy shell: a slow, short stride.
  tortoise: model('/models/tortoise.glb', 1.899, -0.506, 0.6, 0.25),
  // Made by hand in the Meshy web app, with its own eating clip.
  lion: model('/models/lion.glb', 1.899, -0.697, 1, 0.65, { ...MESHY_DOG_CLIPS, eat: 'dog_chigouliang' }),
};

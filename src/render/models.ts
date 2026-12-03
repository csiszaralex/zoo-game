import { getSpecies } from '../data';

export interface ModelDef {
  url: string;
  /** Nose-to-tail length in world units (1 tile = 1 unit) the model is scaled to. */
  length: number;
  /** Uniform scale that brings the model to `length`. */
  scale: number;
  /** Walking speed in world units (tiles) per second. */
  walkSpeed: number;
  clips: { idle: string; walk: string; eat: string };
}

const ANIMATED_PACK_CLIPS = { idle: 'Idle', walk: 'Walk', eat: 'Eating' } as const;

/**
 * `rawLength` is the nose-to-tail extent of the bind-pose mesh in glTF units, after the 100x node scale
 * in the files (POSITION accessor min/max along the mesh's long axis). All six models face +Z and stand
 * with their feet at y = 0.
 */
function model(url: string, rawLength: number, length: number, walkSpeed: number, clips: ModelDef['clips']): ModelDef {
  return { url, length, scale: length / rawLength, walkSpeed, clips };
}

/** Key = SpeciesDef.model. Clip names are checked against the files in models.test.ts. */
export const MODELS: Record<string, ModelDef> = {
  // The Farm Animal Pack zebra has no eating clip, so eat falls back to the idle clip.
  zebra: model('/models/zebra.glb', 9.3, 0.9, 0.6, { idle: 'Armature|Idle', walk: 'Armature|Walk', eat: 'Armature|Idle' }),
  donkey: model('/models/donkey.glb', 4.7, 0.85, 0.55, { ...ANIMATED_PACK_CLIPS }),
  alpaca: model('/models/alpaca.glb', 4.3, 0.75, 0.5, { ...ANIMATED_PACK_CLIPS }),
  deer: model('/models/deer.glb', 4.4, 0.85, 0.6, { ...ANIMATED_PACK_CLIPS }),
  // The fox's raw length includes its long tail.
  fox: model('/models/fox.glb', 5.9, 0.5, 0.4, { ...ANIMATED_PACK_CLIPS }),
  wolf: model('/models/wolf.glb', 5.5, 0.7, 0.5, { ...ANIMATED_PACK_CLIPS }),
};

/**
 * Model keys of species whose model has not arrived yet; HabitatPanel hides these species from the buy list.
 * When a model arrives its key moves from here to MODELS (models.test.ts checks every species is in exactly one).
 */
export const PENDING_MODELS: ReadonlySet<string> = new Set([
  'lion', 'giraffe', 'elephant', 'crocodile', 'rhino', 'hippo', 'cheetah', 'tiger', 'brown_bear', 'polar_bear',
  'panda', 'camel', 'goat', 'snow_leopard', 'raccoon', 'red_panda', 'capybara', 'tortoise', 'boar', 'indian_rhino',
  'asian_elephant', 'bactrian_camel', 'okapi', 'leopard', 'hyena', 'reindeer', 'bison', 'meerkat',
]);

export function hasModel(speciesId: string): boolean {
  return Object.hasOwn(MODELS, getSpecies(speciesId).model);
}

export interface ModelDef {
  url: string;
  scale: number;
  clips: { idle: string; walk: string; eat: string };
}

// Scale = target body length / largest glTF extent (world units, after the 100x node scale in
// the files). 1 tile = 1 world unit. Rough values, they get a visual check in Task 12.
const ANIMATED_PACK_CLIPS = { idle: 'Idle', walk: 'Walk', eat: 'Eating' } as const;

/** Key = SpeciesDef.model. Clip names are checked against the files in models.test.ts. */
export const MODELS: Record<string, ModelDef> = {
  // The Farm Animal Pack zebra has no eating clip, so eat falls back to the idle clip.
  zebra: {
    url: '/models/zebra.glb',
    scale: 0.152,
    clips: { idle: 'Armature|Idle', walk: 'Armature|Walk', eat: 'Armature|Idle' },
  },
  donkey: { url: '/models/donkey.glb', scale: 0.267, clips: { ...ANIMATED_PACK_CLIPS } },
  alpaca: { url: '/models/alpaca.glb', scale: 0.345, clips: { ...ANIMATED_PACK_CLIPS } },
  deer: { url: '/models/deer.glb', scale: 0.31, clips: { ...ANIMATED_PACK_CLIPS } },
  fox: { url: '/models/fox.glb', scale: 0.135, clips: { ...ANIMATED_PACK_CLIPS } },
  wolf: { url: '/models/wolf.glb', scale: 0.164, clips: { ...ANIMATED_PACK_CLIPS } },
};

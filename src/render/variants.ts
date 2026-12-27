import { SRGBColorSpace, TextureLoader, type Texture } from 'three';
import { assetUrl } from '../assetUrl';
import { liveGenesOf } from '../data';
import { visibleVariant, type Animal } from '../game';

/**
 * Base colour texture of each colour variant in play (GeneDef.textureReady), by gene id: the Meshy retexture of the
 * species' model with its original UV (docs/art/animal-models.md "Átszínezés"), so it fits the game's rigged model;
 * imported by `pnpm import-texture` (tools/models/import-texture.ts).
 */
export const VARIANT_TEXTURES: Readonly<Record<string, string>> = {
  goldenZebra: '/textures/zebra_golden.webp',
  whiteDonkey: '/textures/donkey_white.webp',
  blackAlpaca: '/textures/alpaca_black.webp',
  brownAlpaca: '/textures/alpaca_brown.webp',
  whiteAlpaca: '/textures/alpaca_white.webp',
  whiteDeer: '/textures/deer_white.webp',
  silverFox: '/textures/fox_silver.webp',
  crossFox: '/textures/fox_cross.webp',
  blackWolf: '/textures/wolf_black.webp',
  albinoRaccoon: '/textures/raccoon_albino.webp',
  albinoCrocodile: '/textures/crocodile_albino.webp',
  whiteCamel: '/textures/camel_white.webp',
  whiteReindeer: '/textures/reindeer_white.webp',
  kingCheetah: '/textures/cheetah_king.webp',
  whiteBison: '/textures/bison_white.webp',
  blackPanther: '/textures/leopard_black.webp',
  whiteTiger: '/textures/tiger_white.webp',
  goldenTiger: '/textures/tiger_golden.webp',
  whiteGiraffe: '/textures/giraffe_white.webp',
  brownPanda: '/textures/panda_brown.webp',
  whiteLion: '/textures/lion_white.webp',
};

/** The texture the animal is drawn with instead of its species' own: that of the variant it shows, or null. */
export function variantTextureUrl(a: Animal): string | null {
  const gene = visibleVariant(a, liveGenesOf(a.speciesId));
  return (gene && VARIANT_TEXTURES[gene.id]) ?? null;
}

const loaded = new Map<string, Promise<Texture>>();

/** The variant texture, loaded once and shared: sRGB and not flipped, like the base colour of a glTF file. */
export function loadVariantTexture(url: string): Promise<Texture> {
  let p = loaded.get(url);
  if (!p) {
    p = new TextureLoader().loadAsync(assetUrl(url)).then((tex) => {
      tex.flipY = false;
      tex.colorSpace = SRGBColorSpace;
      return tex;
    });
    loaded.set(url, p);
  }
  return p;
}

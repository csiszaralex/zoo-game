import { SRGBColorSpace, TextureLoader, type Texture } from 'three';
import { liveGenesOf } from '../data';
import { visibleVariant, type Animal } from '../game';

/**
 * Base colour texture of each colour variant in play (GeneDef.textureReady), by gene id: the Meshy retexture of the
 * species' model with its original UV (docs/art/animal-models.md "Átszínezés"), so it fits the game's rigged model;
 * imported by `pnpm import-texture` (tools/models/import-texture.ts).
 */
export const VARIANT_TEXTURES: Readonly<Record<string, string>> = {
  whiteTiger: '/textures/tiger_white.jpg',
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
    p = new TextureLoader().loadAsync(url).then((tex) => {
      tex.flipY = false;
      tex.colorSpace = SRGBColorSpace;
      return tex;
    });
    loaded.set(url, p);
  }
  return p;
}

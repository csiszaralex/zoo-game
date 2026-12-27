import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_GENES, liveGenesOf } from '../data';
import { testAnimal } from '../game/testAnimal';
import { VARIANT_TEXTURES, variantTextureUrl } from './variants';

describe('variant textures', () => {
  it('both tiger genes are in play', () => {
    expect(liveGenesOf('tiger').map((g) => g.id)).toEqual(['whiteTiger', 'goldenTiger']);
  });

  it('a zebra cub with two golden genes gets the golden zebra texture, a zebra without the gene key none', () => {
    const zebra = testAnimal(2, 'zebra', 'f');
    expect(variantTextureUrl({ ...zebra, genes: { goldenZebra: 2 } })).toBe('/textures/zebra_golden.webp');
    expect(variantTextureUrl({ ...zebra, genes: {} })).toBeNull();
  });

  it('every gene in play has a texture file under public', () => {
    for (const g of ALL_GENES.filter((x) => x.textureReady)) {
      const url = VARIANT_TEXTURES[g.id];
      expect(url, g.id).toBeDefined();
      expect(existsSync(join(process.cwd(), 'public', url!)), url).toBe(true);
    }
  });

  it('a tiger showing the white variant gets its texture, a carrier and a plain tiger none', () => {
    const tiger = testAnimal(1, 'tiger', 'f');
    expect(variantTextureUrl({ ...tiger, genes: { whiteTiger: 2 } })).toBe(VARIANT_TEXTURES.whiteTiger);
    expect(variantTextureUrl({ ...tiger, genes: { whiteTiger: 1 } })).toBeNull();
    expect(variantTextureUrl(tiger)).toBeNull();
  });
});

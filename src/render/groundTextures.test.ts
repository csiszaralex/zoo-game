import { Color } from 'three';
import { describe, expect, it } from 'vitest';
import { grassPixels } from './groundTextures';
import { PALETTE } from './palette';

/** Mean of the grass texture in linear color: the texture is sampled as sRGB, the material color multiplies it linearly. */
function linearMean(pixels: Uint8Array): number {
  let sum = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const c = pixels[i]! / 255;
    sum += c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }
  return sum / (pixels.length / 4);
}

describe('grass texture', () => {
  it('has the linear mean the palette comment names (0.842)', () => {
    expect(linearMean(grassPixels())).toBeCloseTo(0.842, 3);
  });

  it('tints the grid tiles, on average, the meadow green', () => {
    const k = linearMean(grassPixels());
    const grass = new Color(PALETTE.grass);
    const tile = new Color(grass.r * k, grass.g * k, grass.b * k);
    const meadow = new Color(PALETTE.meadow);
    // Within one 8-bit sRGB step per channel.
    const bytes = (hex: number) => [(hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff];
    const [t, m] = [bytes(tile.getHex()), bytes(meadow.getHex())];
    for (let i = 0; i < 3; i++) expect(Math.abs(t[i]! - m[i]!), `channel ${i}`).toBeLessThanOrEqual(1);
  });
});

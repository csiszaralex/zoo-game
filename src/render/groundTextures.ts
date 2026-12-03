import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace } from 'three';
import { between, seeded } from './random';

/**
 * Light grey textures, one tile each, that the material color tints: grass blades for the grid tiles, cobbles for the
 * path tiles. Both tile seamlessly with their neighbours.
 */
export const GROUND_TEXTURE_PX = 64;

/** Brightness of the faint line along the tile's top and left edge, which keeps the grid readable. */
const GRASS_EDGE = 0.9;
const GRASS_BLADES = 220;

/** Grass: a mottled light ground with short darker and lighter blade strokes. Gray RGBA, `n` x `n` pixels. */
export function grassPixels(n: number = GROUND_TEXTURE_PX): Uint8Array {
  const rand = seeded(0x96a55);
  const v = new Float32Array(n * n).map(() => between(0.9, 0.97, rand));
  for (let b = 0; b < GRASS_BLADES; b++) {
    const x = Math.floor(rand() * n);
    const y = Math.floor(rand() * n);
    const len = 2 + Math.floor(rand() * 3);
    const shade = rand() < 0.6 ? between(0.74, 0.84, rand) : between(1, 1.06, rand);
    // Blades lean a little to one side; coordinates wrap, so the texture stays seamless.
    const lean = rand() < 0.5 ? -1 : 1;
    for (let i = 0; i < len; i++) {
      const px = (x + (i === len - 1 ? lean : 0) + n) % n;
      const py = (y - i + n) % n;
      v[py * n + px] = shade;
    }
  }
  for (let i = 0; i < n; i++) {
    v[i] = v[i]! * GRASS_EDGE;
    v[i * n] = v[i * n]! * GRASS_EDGE;
  }
  return toGray(v);
}

const COBBLE_ROWS = 4;
const COBBLES_PER_ROW = 4;
const MORTAR = 0.62;

/**
 * Cobbles: COBBLE_ROWS rows of COBBLES_PER_ROW stones, every other row shifted by half a stone, with dark joints and a
 * shade per stone; the corners of each stone are rounded off into the joint.
 */
export function cobblePixels(n: number = GROUND_TEXTURE_PX): Uint8Array {
  const rand = seeded(0xc0bb1e);
  const shades = Array.from({ length: COBBLE_ROWS * COBBLES_PER_ROW }, () => between(0.84, 1, rand));
  const rowH = n / COBBLE_ROWS;
  const stoneW = n / COBBLES_PER_ROW;
  const v = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    const row = Math.floor(y / rowH);
    const shift = row % 2 === 0 ? 0 : stoneW / 2;
    const fy = (y % rowH) + 0.5;
    for (let x = 0; x < n; x++) {
      const sx = (x + shift) % n;
      const stone = Math.floor(sx / stoneW);
      const fx = (sx % stoneW) + 0.5;
      // Distance to the stone's nearest edge, with the corners cut round.
      const ex = Math.min(fx, stoneW - fx);
      const ey = Math.min(fy, rowH - fy);
      const edge = ex < 3 && ey < 3 ? 3 - Math.hypot(3 - ex, 3 - ey) : Math.min(ex, ey);
      const shade = shades[row * COBBLES_PER_ROW + stone]!;
      v[y * n + x] = edge < 1 ? MORTAR : edge < 2 ? (MORTAR + shade) / 2 : shade;
    }
  }
  return toGray(v);
}

function toGray(v: Float32Array): Uint8Array {
  const data = new Uint8Array(v.length * 4);
  for (let i = 0; i < v.length; i++) {
    const g = Math.round(255 * Math.min(1, v[i]!));
    data.set([g, g, g, 255], i * 4);
  }
  return data;
}

/** A repeating, mipmapped texture from `n` x `n` RGBA pixels (mipmaps keep the pattern calm when zoomed out). */
function groundTexture(data: Uint8Array, n: number = GROUND_TEXTURE_PX): DataTexture {
  const t = new DataTexture(data, n, n);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

let grass: DataTexture | undefined;
let cobbles: DataTexture | undefined;

/** The grass texture of the grid tiles, made on first use and shared. */
export function grassTexture(): DataTexture {
  grass ??= groundTexture(grassPixels());
  return grass;
}

/** The cobble texture of the path tiles and the entrance approach, made on first use and shared. */
export function cobbleTexture(): DataTexture {
  cobbles ??= groundTexture(cobblePixels());
  return cobbles;
}

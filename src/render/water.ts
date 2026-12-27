import { useFrame } from '@react-three/fiber';
import { DataTexture, LinearFilter, RepeatWrapping, SRGBColorSpace } from 'three';
import { motionTime } from '../store/viewSettings';

/** Texture repeats along the unit length of a strip's u coordinate; the ripples run across the strip. */
const WATER_REPEAT = 6;
/** How fast the ripples drift along the strip, in texture repeats per second. */
const WATER_FLOW = 0.05;
const WATER_TEXTURE_PX = 64;

/** Ripples across the strip: a light texture the water's color tints, seamless in both directions. */
function waterTexture(): DataTexture {
  const n = WATER_TEXTURE_PX;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      // Whole periods along both axes, so the texture tiles without a seam.
      const wave = Math.sin(2 * Math.PI * (x / n) * 2 + 0.6 * Math.sin((2 * Math.PI * y) / n));
      const v = Math.round(255 * (0.82 + 0.18 * (0.5 + 0.5 * wave)));
      data.set([v, v, v, 255], (y * n + x) * 4);
    }
  }
  const t = new DataTexture(data, n, n);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.repeat.set(WATER_REPEAT, 1);
  // A DataTexture filters nearest by default, which would show the ripples as blocks.
  t.magFilter = LinearFilter;
  t.minFilter = LinearFilter;
  t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

let water: DataTexture | undefined;
function sharedWaterTexture(): DataTexture {
  water ??= waterTexture();
  return water;
}

/**
 * The water texture, made on first use and shared by every water in the scene; its offset drifts every frame, so all of
 * it ripples alike. The offset comes from the clock, so several users do not speed it up.
 */
export function useWaterTexture(): DataTexture {
  useFrame(({ clock }) => {
    sharedWaterTexture().offset.x = (motionTime(clock.elapsedTime) * WATER_FLOW) % 1;
  });
  return sharedWaterTexture();
}

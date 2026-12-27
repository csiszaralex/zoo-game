import { useGLTF } from '@react-three/drei';
import { assetUrl } from '../assetUrl';
import { readsModelFiles } from './glbLoader';

/** Neither decoder of drei: Draco is not used, and the Meshopt decoder comes from three.js (glbLoader.ts), which the tests use too. */
const USE_DRACO = false;
const USE_MESHOPT = false;

/** The loaded glTF file at `url` (drei's useGLTF: suspends until it has loaded). */
export function useModelFile(url: string) {
  return useGLTF(assetUrl(url), USE_DRACO, USE_MESHOPT, readsModelFiles);
}

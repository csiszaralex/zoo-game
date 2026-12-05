import { useGLTF } from '@react-three/drei';

/**
 * The model files (the animals from tools/models/import.ts, the props from tools/models/import-props.ts) use neither
 * Draco nor Meshopt compression; turning both off keeps drei from setting up their decoders.
 */
const USE_DRACO = false;
const USE_MESHOPT = false;

/** The loaded glTF file at `url` (drei's useGLTF: suspends until it has loaded). */
export function useModelFile(url: string) {
  return useGLTF(url, USE_DRACO, USE_MESHOPT);
}

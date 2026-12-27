/** Set by vite.config.ts when the game is built: a short hash of each file under public/, by its address. */
declare const __ASSET_HASHES__: Readonly<Record<string, string>> | undefined;

// Not defined in the tools, and empty on the development server, where the files change under the same address.
const HASHES = typeof __ASSET_HASHES__ === 'undefined' ? {} : __ASSET_HASHES__;

/**
 * The address to load a file of public/ from (`/models/zebra.glb`): its content's hash is added, so the browser may keep the
 * file for good (public/_headers) and still gets the new one when it changes. Every file of public/ is loaded by this.
 */
export function assetUrl(path: string): string {
  const hash = HASHES[path];
  return hash ? `${path}?v=${hash}` : path;
}

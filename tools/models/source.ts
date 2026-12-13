import type { ClipSetName } from '../../src/render/models';

/**
 * Path (relative to the repo root) of the source model of species `id` for its clip set: the original Meshy file for
 * `dog`, the re-animated `<id>-<set>.glb` (`pnpm meshy reanimate`) for every other set.
 */
export function modelSourceName(id: string, clipSet: ClipSetName): string {
  return clipSet === 'dog' ? `model-trial/${id}/${id}.glb` : `model-trial/${id}/${id}-${clipSet}.glb`;
}

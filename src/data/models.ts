import { ALL_SPECIES } from './species';
import type { SpeciesDef } from './types';

// Which species are playable: those whose 3D model has arrived. Lives in data (not render) so sim, ui and render
// share one list; render's MODELS (src/render/models.ts) holds the model files themselves. The game rules
// (src/game) do not know about models.

/**
 * Model keys (SpeciesDef.model) of species whose model has not arrived yet. When a model arrives its key moves from
 * here to MODELS in src/render/models.ts; models.test.ts there checks every species is in exactly one of the two.
 */
export const PENDING_MODELS: ReadonlySet<string> = new Set(['tortoise', 'meerkat', 'bison', 'reindeer', 'hyena', 'leopard', 'rhino']);

/**
 * Species the player can buy and the scene can draw: those whose model has arrived. The build menu, the habitat
 * panel, the HUD stock pills and the stress saves use only these. The balance and the xp table stay on the full
 * design content (ALL_SPECIES, the reference player's default).
 */
export const SPECIES_WITH_MODEL: readonly SpeciesDef[] = ALL_SPECIES.filter((s) => !PENDING_MODELS.has(s.model));

const WITH_MODEL_IDS: ReadonlySet<string> = new Set(SPECIES_WITH_MODEL.map((s) => s.id));

/** Whether the species has a model (false for an unknown id). */
export function hasModel(speciesId: string): boolean {
  return WITH_MODEL_IDS.has(speciesId);
}

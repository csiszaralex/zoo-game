import { CARE_TYPES, getSpecies, type CareType, type StockItem } from '../data';
import { applyCommand, careStockNeed, type Command, type GameState } from '../game';
import type { ObjectClickTarget } from '../render/Scene';
import type { IconName } from './icons';
import { careIcon } from './icons';
import { clickCommand } from './mode';

// Sweeping (spec docs/superpowers/specs/2026-12-24-sweep-and-daily-care-design.md): with one of these tools picked, a
// drag over the map does its job on everything it passes, and a click on the one thing under it.

/** 'tidy' collects from the shops and the main building, cleans the paths and empties the bins. */
export type SweepTool = CareType | 'tidy';

/** The tools in the order of the tool bar and of the keys 1 to 5. */
export const SWEEP_TOOLS: readonly SweepTool[] = [...CARE_TYPES, 'tidy'];

export const sweepIcon = (tool: SweepTool): IconName => (tool === 'tidy' ? 'coin' : careIcon(tool));

/**
 * What `tool` does to `target`: the command to run, the stock item it lacks (`short`: a sweep buys nothing by itself),
 * or null when there is nothing to do, which a sweep passes over without a word.
 */
export function sweepStep(state: GameState, tool: SweepTool, target: ObjectClickTarget, at: number): { cmd: Command } | { short: StockItem } | null {
  if (tool === 'tidy') {
    const cmd = clickCommand(target, state, at);
    return cmd && applyCommand(state, cmd, at).ok ? { cmd } : null;
  }
  const habitat = state.objects.find((o) => o.id === target);
  if (habitat?.kind !== 'habitat') return null;
  const cmd = { type: 'care', habitatId: habitat.id, care: tool } as const;
  const result = applyCommand(state, cmd, at);
  if (result.ok) return { cmd };
  const first = habitat.animals[0];
  const need = result.error === 'notEnoughStock' && first ? careStockNeed(getSpecies(first.speciesId), habitat.animals.length, tool, 1) : null;
  return need && { short: need.item };
}

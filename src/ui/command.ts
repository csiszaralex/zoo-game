import { applyCommand, type Command, type GameState } from '../game';
import { t } from '../i18n/t';
import { now, useGameStore } from '../store/gameStore';
import { pushToast } from './Toasts';

/** Dispatches a command; a refused one shows its error as a toast. Returns whether it succeeded. */
export function runCommand(cmd: Command): boolean {
  const result = useGameStore.getState().dispatch(cmd);
  if (!result.ok) pushToast(t(`error.${result.error}`), 'error');
  return result.ok;
}

/**
 * Why `cmd` would be refused right now, as display text, or null when it would succeed. A dry run of the
 * pure game logic, so a disabled button shows exactly the error the command would return.
 */
export function blockedReason(state: GameState, cmd: Command, at: number = now()): string | null {
  const result = applyCommand(state, cmd, at);
  return result.ok ? null : t(`error.${result.error}`);
}

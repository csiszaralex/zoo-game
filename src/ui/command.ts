import { applyCommand, waitMs, type Command, type CommandError, type GameState } from '../game';
import { t } from '../i18n/t';
import { playCue } from '../sound/player';
import { cueOfCommand } from '../sound/sounds';
import { now, useGameStore } from '../store/gameStore';
import { whenText } from './animalInfo';
import { pushToast } from './Toasts';

/**
 * How a refused command reads: the error, or for a collect that only came too early when there will be something to
 * collect, which is not the player's mistake and so gets the neutral tone.
 */
export function refusal(state: GameState, cmd: Command, error: CommandError, at: number): { text: string; tone: 'info' | 'error' } {
  const wait = error === 'nothingToCollect' ? waitMs(state, cmd, at) : null;
  if (wait === null) return { text: t(`error.${error}`), tone: 'error' };
  return { text: t('wait.collect', { when: whenText(wait) }), tone: 'info' };
}

/** Dispatches a command; a refused one shows why as a toast (refusal). Returns whether it succeeded. */
export function runCommand(cmd: Command): boolean {
  const result = useGameStore.getState().dispatch(cmd);
  if (!result.ok) {
    const { text, tone } = refusal(useGameStore.getState().state, cmd, result.error, now());
    pushToast(text, tone);
  } else {
    const cue = cueOfCommand(cmd);
    if (cue) playCue(cue);
  }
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

import { applyCommand, waitMs, type Command, type CommandResult, type GameState } from '../game';
import { t } from '../i18n/t';
import { playCue } from '../sound/player';
import { cueOfCommand } from '../sound/sounds';
import { now, useGameStore } from '../store/gameStore';
import { whenText } from './animalInfo';
import { pushToast } from './Toasts';

type Failure = Extract<CommandResult, { ok: false }>;

/** Why a command was refused: a lock says which level opens it. */
export function errorText({ error, level }: Pick<Failure, 'error' | 'level'>): string {
  return level === undefined ? t(`error.${error}`) : t('error.lockedUntil', { level });
}

/**
 * How a refused command reads: the error, or for a collect that only came too early when there will be something to
 * collect, which is not the player's mistake and so gets the neutral tone.
 */
export function refusal(state: GameState, cmd: Command, failure: Pick<Failure, 'error' | 'level'>, at: number): { text: string; tone: 'info' | 'error' } {
  const wait = failure.error === 'nothingToCollect' ? waitMs(state, cmd, at) : null;
  if (wait === null) return { text: errorText(failure), tone: 'error' };
  return { text: t('wait.collect', { when: whenText(wait) }), tone: 'info' };
}

/** Dispatches a command; a refused one shows why as a toast (refusal). Returns whether it succeeded. */
export function runCommand(cmd: Command): boolean {
  const result = useGameStore.getState().dispatch(cmd);
  if (!result.ok) {
    const { text, tone } = refusal(useGameStore.getState().state, cmd, result, now());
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
  return result.ok ? null : errorText(result);
}

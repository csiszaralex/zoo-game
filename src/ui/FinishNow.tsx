import { FINISH_UNLOCK_LEVEL, finishPremium } from '../data';
import type { Command, GameState } from '../game';
import { t } from '../i18n/t';
import { Button } from './Button';
import { PremiumPrice } from './Cards';
import { blockedReason, runCommand } from './command';

interface FinishNowProps extends Omit<Extract<Command, { type: 'finishNow' }>, 'type'> {
  state: GameState;
  endsAt: number;
  at: number;
}

/** Ends a running pairing, nursery stay or gene test for premium; nothing before the level that opens it. */
export function FinishNow({ state, endsAt, at, ...job }: FinishNowProps) {
  if (state.level < FINISH_UNLOCK_LEVEL || endsAt <= at) return null;
  const cmd = { type: 'finishNow', ...job } as const;
  return (
    <Button onClick={() => runCommand(cmd)} reason={blockedReason(state, cmd, at)}>
      <span className="flex items-center gap-1.5">
        {t('premium.finish')}
        <PremiumPrice premium={finishPremium(endsAt - at)} />
      </span>
    </Button>
  );
}

import { useState } from 'react';
import { t } from '../i18n/t';
import { now } from '../store/gameStore';
import { Button } from './Button';
import { downloadRaw } from './download';

/**
 * Shown instead of the game when the save cannot be read. Nothing is written until the player asks for a new game;
 * `onNewGame` sets the save aside first and rejects when that fails.
 */
export function RecoveryScreen({ raw, onNewGame }: { raw: string; onNewGame: () => Promise<void> }) {
  const [phase, setPhase] = useState<'idle' | 'starting' | 'failed'>('idle');
  const startNew = () => {
    setPhase('starting');
    onNewGame().catch((err: unknown) => {
      console.error('Starting a new game failed', err);
      setPhase('failed');
    });
  };
  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center overflow-y-auto bg-mint p-6 text-ink">
      <div className="flex w-full max-w-md flex-col gap-3 rounded-board border-4 border-leaf bg-board p-5 shadow-board">
        <h1 className="text-xl font-extrabold">{t('recovery.title')}</h1>
        <p className="text-sm font-semibold">{t('recovery.safe')}</p>
        <Button variant="primary" onClick={() => window.location.reload()}>
          {t('recovery.retry')}
        </Button>
        <Button onClick={() => downloadRaw(raw, now())}>{t('save.download')}</Button>
        <Button onClick={startNew} disabled={phase === 'starting'}>
          {t('recovery.newGame')}
        </Button>
        <p className="text-xs font-semibold text-ink-soft">{t('recovery.newGameHint')}</p>
        {phase === 'failed' && (
          <p role="alert" className="rounded-card bg-sun-soft p-2.5 text-sm font-semibold ring-1 ring-sun">
            {t('recovery.newGameFailed')}
          </p>
        )}
      </div>
    </div>
  );
}

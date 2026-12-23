import { useState } from 'react';
import { t } from '../i18n/t';
import { now } from '../store/gameStore';
import { Button } from './Button';
import { downloadRaw } from './download';
import { CardAlert, ScreenCard } from './ScreenCard';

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
    <ScreenCard title={t('recovery.title')}>
      <p className="text-sm font-semibold">{t('recovery.safe')}</p>
      <Button variant="primary" onClick={() => window.location.reload()}>
        {t('recovery.retry')}
      </Button>
      <Button onClick={() => downloadRaw(raw, now(), false)}>{t('save.download')}</Button>
      <Button onClick={startNew} disabled={phase === 'starting'}>
        {t('recovery.newGame')}
      </Button>
      <p className="text-xs font-semibold text-ink-soft">{t('recovery.newGameHint')}</p>
      {phase === 'failed' && <CardAlert>{t('recovery.newGameFailed')}</CardAlert>}
    </ScreenCard>
  );
}

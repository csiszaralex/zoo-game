import { useEffect } from 'react';
import { t } from '../i18n/t';
import { putOffUpdate, startUpdate, useUpdate } from '../offline';
import { Button } from './Button';
import { NoticeBar } from './NoticeBar';
import { pushToast, setToastClearance } from './Toasts';

/** How far the bar reaches into the area under the HUD, for the toasts. */
const HEIGHT = 80;

/**
 * Says that a new version has arrived. It never reloads by itself, and put off, the next opening starts the new version anyway.
 * It hangs over the map without moving anything, and waits while the player is `busy` in a panel or a map mode.
 */
export function UpdateBar({ busy }: { busy: boolean }) {
  const shown = useUpdate() && !busy;
  useEffect(() => {
    if (!shown) return;
    setToastClearance('update', HEIGHT);
    return () => setToastClearance('update', 0);
  }, [shown]);
  if (!shown) return null;
  const start = () =>
    startUpdate().catch((err: unknown) => {
      console.error('Saving before the update failed', err);
      pushToast(t('update.failed'), 'error');
    });
  return (
    <div className="relative z-10 h-0">
      <NoticeBar role="status" text={t('update.text')}>
        <Button variant="primary" onClick={() => void start()}>
          {t('update.start')}
        </Button>
        <Button onClick={putOffUpdate}>{t('update.later')}</Button>
      </NoticeBar>
    </div>
  );
}

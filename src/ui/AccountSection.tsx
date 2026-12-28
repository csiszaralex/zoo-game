import { useState } from 'react';
import { t } from '../i18n/t';
import { sync } from '../sync';
import { Button } from './Button';
import { GoogleButton, PrivacyLink } from './GoogleButton';
import { PanelSection } from './Panel';
import { pushToast } from './Toasts';

const timeFormat = new Intl.DateTimeFormat('hu-HU', { timeStyle: 'short' });

/** Signing in and out, how the sync stands, and deleting the account, asked twice. Nothing where there are no accounts. */
export function AccountSection() {
  const { account, trouble, syncedAt, choice } = sync.use();
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  if (account === 'none') return null;

  const run = (job: () => Promise<void>, done: string) => {
    setBusy(true);
    job()
      .then(() => pushToast(done))
      .catch((err: unknown) => {
        console.warn('The account did not answer', err);
        pushToast(t('account.noAnswer'), 'error');
      })
      .finally(() => {
        setBusy(false);
        setAsked(false);
      });
  };

  return (
    <PanelSection sub title={t('account.title')}>
      {account === 'unknown' && <p className="text-sm font-semibold text-ink-soft">{t('account.unknown')}</p>}
      {account === 'out' && (
        <>
          <GoogleButton />
          <p className="text-xs font-semibold text-ink-soft">{t('account.why')}</p>
        </>
      )}
      {account === 'in' && (
        <>
          <p role="status" className="text-sm font-semibold">
            {choice ? t('account.choice') : trouble ? t(`account.${trouble}`) : syncedAt === null ? t('account.syncing') : t('account.synced', { time: timeFormat.format(syncedAt) })}
          </p>
          {choice && (
            <Button variant="primary" onClick={sync.askAgain}>
              {t('choice.title')}
            </Button>
          )}
          {asked ? (
            <div className="flex flex-col gap-2 rounded-card bg-sun-soft p-2.5 ring-1 ring-sun">
              <p className="text-sm font-semibold">{t('account.deleteExplain')}</p>
              <div className="flex gap-2">
                <Button className="flex-1" variant="danger" disabled={busy} onClick={() => run(sync.deleteAccount, t('account.deleted'))}>
                  {t('account.deleteSure')}
                </Button>
                <Button className="flex-1" onClick={() => setAsked(false)}>
                  {t('settings.cancel')}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <Button className="flex-1" disabled={busy} onClick={() => run(sync.signOut, t('account.signOutDone'))}>
                {t('account.signOut')}
              </Button>
              <Button className="flex-1" onClick={() => setAsked(true)}>
                {t('account.delete')}
              </Button>
            </div>
          )}
        </>
      )}
      <PrivacyLink />
    </PanelSection>
  );
}

import { useEffect, useState } from 'react';
import { t } from '../i18n/t';
import { browserSetting } from '../store/browserSetting';
import { useGameStore } from '../store/gameStore';
import { sync } from '../sync';
import { Dialog } from './Dialog';
import { GoogleButton, PrivacyLink } from './GoogleButton';

const { use: useOffer, set } = browserSetting('zoo-account-offer', (raw) => ({ seen: (raw as { seen?: unknown } | null)?.seen === true }));

const close = () => set({ seen: true });

/** Offers the sign-in once per browser, when the page is opened by a player who is past the first steps. */
export function AccountOffer() {
  const seen = useOffer((s) => s.seen);
  const account = sync.use((s) => s.account);
  const away = useGameStore((s) => s.away !== null);
  const [pastFirstSteps] = useState(() => useGameStore.getState().state.firstSteps === null);
  // Whoever has been signed in knows of it: signing out or deleting the account is not answered with an offer.
  useEffect(() => {
    if (account === 'in') close();
  }, [account]);
  // The news of a returning player come first.
  if (seen || account !== 'out' || away || !pastFirstSteps) return null;
  return (
    <Dialog id="account-title" title={t('account.offerTitle')} badge={null} okLabel={t('account.offerNo')} onClose={close}>
      <p className="text-center font-semibold">{t('account.why')}</p>
      <div className="flex flex-col items-center gap-3" onClickCapture={close}>
        <GoogleButton />
      </div>
      <p className="text-center text-sm font-semibold text-ink-soft">{t('account.offerLater')}</p>
      <p className="text-center">
        <PrivacyLink />
      </p>
    </Dialog>
  );
}

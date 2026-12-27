import { useState } from 'react';
import { t } from '../i18n/t';
import { browserSetting } from '../store/browserSetting';
import { Button } from './Button';
import { Dialog } from './Dialog';

const { use: useNotice, set } = browserSetting('zoo-touch-notice', (raw) => ({ seen: (raw as { seen?: unknown } | null)?.seen === true }));

/** Whether a finger is the main pointer: a phone or a tablet. A laptop with a touch screen has its mouse or touchpad first. */
const byTouch = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false;

const close = () => set({ seen: true });

/** Says once per browser on a phone or a tablet that the game is made for a computer, and offers its address to take there. */
export function TouchNotice() {
  const seen = useNotice((s) => s.seen);
  const [copied, setCopied] = useState<boolean | null>(null);
  if (!byTouch || seen) return null;

  const address = window.location.origin;
  const copy = () => {
    // A page without https has no clipboard; the address is then shown to select.
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(address))
      .then(
        () => setCopied(true),
        () => setCopied(false),
      );
  };
  return (
    <Dialog id="touch-title" title={t('touch.title')} badge={null} okLabel={t('touch.ok')} onClose={close}>
      <p className="text-center font-semibold">{t('touch.text')}</p>
      <Button onClick={copy}>{t('touch.copy')}</Button>
      {copied !== null && (
        <p role="status" className="text-center text-sm font-bold select-text">
          {copied ? t('touch.copied') : t('touch.copyFailed', { address })}
        </p>
      )}
      <p className="text-center text-sm font-semibold text-ink-soft">{t('touch.save')}</p>
    </Dialog>
  );
}

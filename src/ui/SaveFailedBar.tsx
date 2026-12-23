import { t } from '../i18n/t';
import { useSaveStatus } from '../store/gameStore';
import { Button } from './Button';
import { downloadSave } from './download';

/** Stands under the HUD while the game cannot be saved (useSaveStatus), and goes by itself once a retry succeeds. */
export function SaveFailedBar() {
  const failed = useSaveStatus((s) => s.failed);
  if (!failed) return null;
  return (
    <div
      role="alert"
      className="pointer-events-auto mx-auto mt-2 flex w-[calc(100%-1rem)] max-w-2xl items-center gap-3 rounded-board border-4 border-sun bg-sun-soft p-2 text-sm text-ink shadow-board"
    >
      <p className="flex-1 font-semibold">{t('save.failed')}</p>
      <Button onClick={downloadSave}>{t('save.download')}</Button>
    </div>
  );
}

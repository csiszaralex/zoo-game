import { t } from '../i18n/t';
import { useSaveStatus } from '../store/gameStore';
import { Button } from './Button';
import { downloadSave } from './download';
import { NoticeBar } from './NoticeBar';

/** Stands under the HUD while the game cannot be saved (useSaveStatus), and goes by itself once a retry succeeds. */
export function SaveFailedBar() {
  const failed = useSaveStatus((s) => s.failed);
  if (!failed) return null;
  return (
    <NoticeBar role="alert" text={t('save.failed')}>
      <Button onClick={downloadSave}>{t('save.download')}</Button>
    </NoticeBar>
  );
}

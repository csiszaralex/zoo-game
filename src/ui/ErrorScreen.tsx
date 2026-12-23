import { Component, useState, type ReactNode } from 'react';
import { t } from '../i18n/t';
import { now } from '../store/gameStore';
import { Button } from './Button';
import { downloadAnySave } from './download';
import { errorReport } from './errorReport';
import { CardAlert, ScreenCard } from './ScreenCard';
import { graphicsCard } from './webgl';

type Notice = 'copied' | 'copyFailed' | 'noSave' | 'downloadFailed';

/**
 * Shown instead of the game when it cannot start or stops with an error: reload, save download, and a report to copy.
 * The report is on the page too, as text to select, since a page without https has no clipboard.
 */
export function ErrorScreen({ error, title, text }: { error: unknown; title: string; text: string }) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [report] = useState(() =>
    errorReport(error, { at: now(), version: __APP_VERSION__, browser: navigator.userAgent, gpu: graphicsCard() }),
  );
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(report);
      setNotice('copied');
    } catch {
      setNotice('copyFailed');
    }
  };
  const download = async () => {
    try {
      setNotice((await downloadAnySave()) ? null : 'noSave');
    } catch (err) {
      console.error('Reading the save failed', err);
      setNotice('downloadFailed');
    }
  };
  return (
    <ScreenCard title={title}>
      <p className="text-sm font-semibold">{text}</p>
      <Button variant="primary" onClick={() => window.location.reload()}>
        {t('crash.reload')}
      </Button>
      <Button onClick={() => void download()}>{t('save.download')}</Button>
      <Button onClick={() => void copy()}>{t('crash.copy')}</Button>
      {notice && <CardAlert>{t(`crash.${notice}`)}</CardAlert>}
      <details className="text-xs">
        <summary className="cursor-pointer font-semibold text-ink-soft">{t('crash.details')}</summary>
        <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-card bg-mint p-2 select-text">{report}</pre>
      </details>
    </ScreenCard>
  );
}

/** Shows the ErrorScreen in place of the app when drawing it throws. React catches render errors only in a class. */
export class AppErrorBoundary extends Component<{ children: ReactNode }, { failure: { error: unknown } | null }> {
  override state: { failure: { error: unknown } | null } = { failure: null };

  static getDerivedStateFromError(error: unknown) {
    return { failure: { error } };
  }

  override render(): ReactNode {
    const { failure } = this.state;
    if (!failure) return this.props.children;
    return <ErrorScreen error={failure.error} title={t('crash.title')} text={t('crash.text')} />;
  }
}

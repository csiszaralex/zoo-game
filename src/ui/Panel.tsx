import type { ReactNode } from 'react';
import { t } from '../i18n/t';
import { Button } from './Button';

/** Side panel frame shared by the build menu, the habitat panel and the stock panel. */
export function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="pointer-events-auto absolute bottom-2 right-2 top-24 flex w-80 max-w-[calc(100%-1rem)] flex-col gap-3 overflow-y-auto rounded-xl bg-white/90 p-3 text-stone-800 shadow-lg backdrop-blur">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{title}</h2>
        <Button onClick={onClose}>{t('common.close')}</Button>
      </div>
      {children}
    </div>
  );
}

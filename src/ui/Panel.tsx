import type { ReactNode } from 'react';
import { t } from '../i18n/t';
import { Button } from './Button';
import { Icon } from './Icon';
import type { IconName } from './icons';

interface PanelProps {
  title: string;
  icon: IconName;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Side panel frame shared by the build menu, the habitat, stock and settings panels: a white board framed in
 * leaf green with a green title plate. It fills the height of the area under the HUD (App) and scrolls inside.
 */
export function Panel({ title, icon, onClose, children }: PanelProps) {
  return (
    <div className="pointer-events-auto absolute bottom-2 right-2 top-2 flex w-[22rem] max-w-[calc(100%-1rem)] flex-col overflow-hidden rounded-board border-4 border-leaf bg-board text-ink shadow-board">
      <div className="flex items-center gap-2 bg-leaf py-1.5 pl-2 pr-1.5 text-white">
        <span className="grid size-9 place-items-center rounded-full bg-white">
          <Icon name={icon} className="size-6" />
        </span>
        <h2 className="flex-1 truncate text-xl font-extrabold">{title}</h2>
        <Button onClick={onClose} label={t('common.close')} shape="icon">
          <Icon name="close" className="size-4" />
        </Button>
      </div>
      <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3">{children}</div>
    </div>
  );
}

/** A titled group inside a panel. */
export function PanelSection({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      {title && <h3 className="text-base font-extrabold">{title}</h3>}
      {children}
    </section>
  );
}

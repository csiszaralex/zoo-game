import type { ReactNode } from 'react';
import { t } from '../i18n/t';
import { ARROW_KEYS_UI_ATTR } from '../render/view';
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
 * Side panel frame shared by the build menu, the habitat, shop, stock and settings panels: a white board framed in
 * leaf green with a green title plate. It fills the height of the area under the HUD (App) and scrolls inside.
 * The scrolling body keeps the arrow keys (ARROW_KEYS_UI_ATTR) while the focus is in it, so they scroll the list
 * instead of panning the map. Its children keep their height (shrink-0): a full panel scrolls instead of squeezing a
 * button with a long reason. tabIndex -1 lets a click on a bare spot of the list focus it (not reachable by Tab).
 */
export function Panel({ title, icon, onClose, children }: PanelProps) {
  return (
    <div className="pointer-events-auto absolute bottom-2 right-2 top-2 flex w-[22rem] max-w-[calc(100%-1rem)] flex-col overflow-hidden rounded-board border-4 border-leaf bg-board text-ink shadow-board">
      <div className="flex items-center gap-2 bg-leaf py-1.5 pl-2 pr-1.5 text-white">
        <span className="grid size-9 place-items-center rounded-full bg-white">
          <Icon name={icon} className="size-6" />
        </span>
        <h2 className="line-clamp-2 flex-1 text-xl leading-tight font-extrabold">{title}</h2>
        <Button onClick={onClose} label={t('common.close')} shape="icon">
          <Icon name="close" className="size-4" />
        </Button>
      </div>
      <div {...{ [ARROW_KEYS_UI_ATTR]: '' }} tabIndex={-1} className="flex flex-1 flex-col gap-3 overflow-y-auto p-3 outline-none *:shrink-0">
        {children}
      </div>
    </div>
  );
}

/** A titled group inside a panel; `sub` when it stands under a heading of the panel's own (SettingsPanel). */
export function PanelSection({ title, sub = false, children }: { title?: string; sub?: boolean; children: ReactNode }) {
  const Heading = sub ? 'h4' : 'h3';
  return (
    <section className="flex flex-col gap-2">
      {title && <Heading className="text-base font-extrabold">{title}</Heading>}
      {children}
    </section>
  );
}

/** A name and its value in a two-column <dl> of a panel. */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="font-bold text-ink-soft">{label}</dt>
      <dd className="flex items-center gap-1 font-semibold">{children}</dd>
    </>
  );
}

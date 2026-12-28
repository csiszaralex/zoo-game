import { useEffect, useRef, type ReactNode } from 'react';
import { t } from '../i18n/t';
import { Button, type ButtonVariant } from './Button';

/**
 * A question inside a panel, right where the button that asks it was pressed: it scrolls itself into view and takes the focus, so
 * it is noticed in a long panel too. `onNo` is always "Mégse".
 */
export function Question({ children, yes, variant = 'primary', onYes, onNo }: { children: ReactNode; yes: string; variant?: ButtonVariant; onYes: () => void; onNo: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'nearest' });
    box.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div ref={box} tabIndex={-1} role="group" className="flex flex-col gap-2 rounded-card bg-sun-soft p-2.5 ring-1 ring-sun outline-none">
      <p className="text-sm font-semibold">{children}</p>
      <div className="flex gap-2">
        <Button className="flex-1" variant={variant} onClick={onYes}>
          {yes}
        </Button>
        <Button className="flex-1" onClick={onNo}>
          {t('settings.cancel')}
        </Button>
      </div>
    </div>
  );
}

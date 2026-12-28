import { useEffect, useRef, type ReactNode } from 'react';
import { usePhotoMode } from '../render/photo';
import { ARROW_KEYS_UI_ATTR } from '../render/view';
import { Button } from './Button';
import { useDialogTurn, type DialogId } from './dialogs';
import { useFocusTrap } from './focusTrap';

/**
 * A modal card in the middle of the page (LevelUpDialog, AwayCard): a title with a `badge` under it, scrolling content,
 * and a button that closes it, as Enter and Escape do, after the button of `action` when the dialog asks something. It takes the keys on document, before App's listener on window,
 * so App does not also close a panel or leave a mode (as LevelBadge does). `over` is drawn over the card. It waits
 * for its turn among the others (dialogs.ts), and in photo mode until the player is back.
 */
export function Dialog(props: DialogProps) {
  return usePhotoMode((s) => s.on) ? null : <WaitingDialog {...props} />;
}

function WaitingDialog(props: DialogProps) {
  return useDialogTurn(props.id) && <OpenDialog {...props} />;
}

interface DialogProps {
  id: DialogId;
  title: string;
  badge: ReactNode;
  children: ReactNode;
  okLabel: string;
  /** What the dialog asks about; its button is disabled while there is a reason. */
  action?: { label: string; reason: string | null; onClick: () => void };
  /** Must keep its identity between renders: the key listener depends on it. */
  onClose: () => void;
  over?: ReactNode;
}

function OpenDialog({ id, title, badge, children, okLabel, action, onClose, over }: DialogProps) {
  const box = useRef<HTMLDivElement>(null);
  const ok = useRef<HTMLButtonElement>(null);
  // Before the focus moves in, so it goes back to where it was.
  useFocusTrap(box);
  // The focus moves into the dialog, so Space presses its button.
  useEffect(() => ok.current?.focus(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== 'Escape' && e.key !== 'Enter') || e.defaultPrevented) return;
      // Enter on a button in the dialog presses that button.
      if (e.key === 'Enter' && e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    // ARROW_KEYS_UI_ATTR: while the focus is in the dialog the arrow keys do not pan the map behind it.
    <div
      ref={box}
      className="pointer-events-auto absolute inset-0 z-20 grid animate-fade-in place-items-center bg-ink/40 p-4 motion-reduce:animate-none"
      role="dialog"
      aria-modal
      aria-labelledby={`dialog-${id}`}
      {...{ [ARROW_KEYS_UI_ATTR]: '' }}
    >
      {/* The card pops in, and `over` lies over it (outside its overflow-hidden, so it is not cut off).
          min-h-0: as the grid item this wrapper would otherwise grow to its content, and long content would push
          the button off screen instead of scrolling. */}
      <div className="relative flex max-h-full min-h-0 w-full max-w-md animate-pop-in flex-col motion-reduce:animate-none">
        <div className="flex max-h-full min-h-0 w-full flex-col overflow-hidden rounded-board border-4 border-leaf bg-board text-ink shadow-board">
          <div className="flex flex-col items-center gap-1 bg-leaf px-4 py-3 text-white">
            <h2 id={`dialog-${id}`} className="text-2xl font-extrabold">
              {title}
            </h2>
            {badge}
          </div>
          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto p-4">{children}</div>
          {/* Outside the scrolling content, so the button stays on screen however long that is. */}
          <div className="flex shrink-0 justify-center gap-3 border-t-2 border-edge p-3">
            {action && (
              <Button onClick={action.onClick} reason={action.reason} variant="primary" shape="wide">
                {action.label}
              </Button>
            )}
            <Button ref={ok} onClick={onClose} variant={action ? 'plain' : 'primary'} shape="wide">
              {okLabel}
            </Button>
          </div>
        </div>
        {over}
      </div>
    </div>
  );
}

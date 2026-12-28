import { useEffect, type RefObject } from 'react';

const TAKES_FOCUS = 'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled)';

/** Where Tab goes from item `at` of `count` (-1: from outside them) when the browser must not decide, or null when it may. */
export function trappedStep(at: number, count: number, back: boolean): number | null {
  if (at === -1) return back ? count - 1 : 0;
  if (back && at === 0) return count - 1;
  if (!back && at === count - 1) return 0;
  return null;
}

/** Keeps Tab inside `box` while the caller is on the page, and gives the focus back to where it was after. */
export function useFocusTrap(box: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const before = document.activeElement;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !box.current) return;
      const items = [...box.current.querySelectorAll<HTMLElement>(TAKES_FOCUS)];
      const to = trappedStep(items.indexOf(document.activeElement as HTMLElement), items.length, e.shiftKey);
      if (to === null) return;
      e.preventDefault();
      items[to]?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, [box]);
}

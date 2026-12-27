/**
 * The key of a button's keyboard shortcut (src/ui/shortcuts.ts, src/render/keys.ts) in its top right corner; the button
 * needs the `relative` class. Hidden from screen readers: the button's own label names the action.
 */
export function KeyHint({ k }: { k: string }) {
  return (
    <kbd
      aria-hidden
      className="pointer-events-none absolute top-0.5 right-0.5 rounded bg-white/85 px-1 font-sans text-[0.625rem] leading-tight font-extrabold text-ink-soft ring-1 ring-edge"
    >
      {k}
    </kbd>
  );
}

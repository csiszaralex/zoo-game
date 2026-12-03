import type { ReactNode } from 'react';

/** plain: white; primary: leaf green (also a pressed plain button); danger: berry red, for selling a habitat and demolish mode. */
export type ButtonVariant = 'plain' | 'primary' | 'danger';

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  plain: 'bg-board text-ink shadow-press ring-1 ring-edge hover:bg-leaf-soft disabled:hover:bg-board',
  primary: 'bg-leaf text-white shadow-press-leaf hover:brightness-110 disabled:hover:brightness-100',
  danger: 'bg-berry text-white shadow-press-berry hover:brightness-110 disabled:hover:brightness-100',
};

/**
 * Padding and content alignment per use. They are chosen here, never overridden through className: two
 * Tailwind utilities of the same property (px-3 and px-1) win by their order in the generated CSS, not by
 * their order in className, so an override would silently lose.
 */
export type ButtonShape = 'text' | 'wide' | 'icon' | 'tab' | 'dock' | 'card';

const SHAPE_CLASS: Record<ButtonShape, string> = {
  text: 'items-center justify-center px-3 py-1.5',
  wide: 'items-center justify-center px-5 py-1.5',
  icon: 'items-center justify-center p-0',
  tab: 'items-center justify-center px-0.5 py-1',
  dock: 'items-center justify-center px-1 py-2',
  card: 'items-stretch justify-start p-2',
};

const REASON_CLASS: Record<ButtonVariant, string> = {
  plain: 'text-ink-soft',
  primary: 'text-white/85',
  danger: 'text-white/85',
};

interface ButtonProps {
  onClick: () => void;
  children: ReactNode;
  /** Shown under the label when present; a button with a reason is disabled. */
  reason?: string | null;
  disabled?: boolean;
  /**
   * State of a toggle (the selected build tab, demolish mode): sets aria-pressed, and a pressed plain button is
   * drawn as primary. Leave it undefined on a button that is not a toggle.
   */
  pressed?: boolean;
  variant?: ButtonVariant;
  shape?: ButtonShape;
  /** Accessible name for a button whose content is only an icon. */
  label?: string;
  /**
   * Only classes for properties the base classes do not set, such as w-* or flex-1. Padding and alignment come
   * from `shape`; min-w-* / min-h-* would lose to the base min-w-11 / min-h-11 (see SHAPE_CLASS).
   */
  className?: string;
}

/**
 * The UI's only button: at least 44x44 px (min-h-11 / min-w-11) for touch, disabled with its reason shown.
 * It stands on a 3 px edge (shadow-press*, src/index.css) and sinks onto it while pressed.
 */
export function Button({ onClick, children, reason, disabled, pressed, variant = 'plain', shape = 'text', label, className = '' }: ButtonProps) {
  const off = disabled === true || (reason !== undefined && reason !== null);
  const look = pressed === true && variant === 'plain' ? 'primary' : variant;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={off}
      aria-pressed={pressed}
      aria-label={label}
      title={label}
      className={`flex min-h-11 min-w-11 flex-col gap-0.5 rounded-control text-sm font-bold transition-[translate,box-shadow,filter] duration-75 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-sun active:translate-y-[3px] active:shadow-none disabled:cursor-not-allowed disabled:opacity-55 disabled:active:translate-y-0 motion-reduce:transition-none ${SHAPE_CLASS[shape]} ${VARIANT_CLASS[look]} ${className}`}
    >
      {children}
      {reason && <span className={`text-xs font-semibold ${REASON_CLASS[look]}`}>{reason}</span>}
    </button>
  );
}

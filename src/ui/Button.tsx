import type { ReactNode, Ref } from 'react';

/**
 * plain: white; mint: the plain look on the mint tint (the HUD stock pills); primary: leaf green (also a pressed plain
 * button); danger: berry red, for selling a habitat and demolish mode.
 */
export type ButtonVariant = 'plain' | 'mint' | 'primary' | 'danger';

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  plain: 'bg-board text-ink shadow-press ring-1 ring-edge hover:bg-leaf-soft',
  mint: 'bg-mint text-ink shadow-press ring-1 ring-edge hover:bg-leaf-soft',
  primary: 'bg-leaf text-white shadow-press-leaf hover:brightness-110',
  danger: 'bg-berry text-white shadow-press-berry hover:brightness-110',
};

/** The 44x44 px touch minimum, as the button's own size. */
const TOUCH = 'min-h-11 min-w-11';

/**
 * Padding, corner radius, content alignment and the touch minimum per use. They are chosen here, never overridden
 * through className: two Tailwind utilities of the same property (px-3 and px-1) win by their order in the generated
 * CSS, not by their order in className, so an override would silently lose.
 */
export type ButtonShape = 'text' | 'wide' | 'icon' | 'tab' | 'dock' | 'card' | 'badge' | 'dot' | 'pill';

const SHAPE_CLASS: Record<ButtonShape, string> = {
  text: `${TOUCH} items-center justify-center rounded-control px-3 py-1.5`,
  wide: `${TOUCH} items-center justify-center rounded-control px-5 py-1.5`,
  icon: `${TOUCH} items-center justify-center rounded-control p-0`,
  tab: `${TOUCH} items-center justify-center rounded-control px-0.5 py-1`,
  dock: `${TOUCH} items-center justify-center rounded-control px-2 py-1.5`,
  card: `${TOUCH} items-stretch justify-start rounded-control p-2`,
  /** A round button (the HUD level badge). */
  badge: `${TOUCH} items-center justify-center rounded-full p-0`,
  /** A dot on the map (a care bubble behind the most urgent ones, CareBubbles): 16 px drawn, a transparent ::before around it takes touches on 36 px, less than TOUCH since dots stand close together. */
  dot: "relative size-4 rounded-full p-0 before:absolute before:-inset-2.5 before:content-['']",
  /**
   * A small pill led by an icon (the HUD stock pills): drawn lower than 44 px, but a transparent ::before, 44 px high
   * and centred on it, takes the touches above and below, so the touch area stays 44x44 px. Leave 44 px of height
   * around it so neighbouring touch areas do not overlap.
   */
  pill: "relative min-w-11 items-center justify-center rounded-full py-1 pl-1.5 pr-2.5 before:absolute before:inset-x-0 before:top-1/2 before:h-11 before:-translate-y-1/2 before:content-['']",
};

/**
 * A disabled button of any variant: flat, without its edge, and pale, with only its pictures faded. The text stays at full
 * strength, since it says why the button is off (src/ui/contrast.test.ts checks the pair of colours).
 */
const OFF = 'cursor-not-allowed bg-mint text-ink-soft ring-1 ring-edge [&_img]:opacity-50';

const POINTED = 'animate-point outline-4 outline-offset-1 outline-sun motion-reduce:animate-none';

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
  /** State of a button that shows and hides something (the HUD level details): sets aria-expanded. */
  expanded?: boolean;
  variant?: ButtonVariant;
  shape?: ButtonShape;
  /** The next first step points at it (usePointed): a breathing outline, a still one with reduced motion. */
  pointed?: boolean;
  /** Accessible name for a button whose content is only an icon. */
  label?: string;
  /**
   * Only classes for properties the base and shape classes do not set, such as w-* or flex-1. Padding, radius,
   * alignment and the min-w-* / min-h-* touch minimum come from `shape` (see SHAPE_CLASS).
   */
  className?: string;
  /** The rendered button, for moving the focus to it (the level-up dialog's "Szuper"). */
  ref?: Ref<HTMLButtonElement>;
}

/**
 * The UI's button (an on/off setting is a Switch): a touch area of at least 44x44 px (TOUCH, or the pill's ::before; only the map's dot has less), disabled with its reason
 * shown.
 * It stands on a 3 px edge (shadow-press*, src/index.css) and sinks onto it while pressed.
 */
export function Button({ onClick, children, reason, disabled, pressed, expanded, variant = 'plain', shape = 'text', pointed = false, label, className = '', ref }: ButtonProps) {
  const off = disabled === true || (reason !== undefined && reason !== null);
  const look = pressed === true && variant === 'plain' ? 'primary' : variant;
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      disabled={off}
      aria-pressed={pressed}
      aria-expanded={expanded}
      aria-label={label}
      title={label}
      className={`flex flex-col gap-0.5 text-sm font-bold transition-[translate,box-shadow,filter] duration-75 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-sun not-disabled:active:translate-y-[3px] active:shadow-none motion-reduce:transition-none ${SHAPE_CLASS[shape]} ${off ? OFF : VARIANT_CLASS[look]} ${pointed ? POINTED : ''} ${className}`}
    >
      {children}
      {reason && <span className="text-xs font-semibold">{reason}</span>}
    </button>
  );
}

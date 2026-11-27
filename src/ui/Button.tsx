import type { ReactNode } from 'react';

interface ButtonProps {
  onClick: () => void;
  children: ReactNode;
  /** Shown under the label when present; a button with a reason is disabled. */
  reason?: string | null;
  disabled?: boolean;
  /** Highlighted (e.g. the selected tab). */
  active?: boolean;
  className?: string;
}

/** The UI's only button: at least 44x44 px (min-h-11 / min-w-11) for touch, disabled with its reason shown. */
export function Button({ onClick, children, reason, disabled, active, className = '' }: ButtonProps) {
  const off = disabled === true || (reason !== undefined && reason !== null);
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={off}
      className={`flex min-h-11 min-w-11 flex-col items-center justify-center rounded-lg px-3 py-1 text-sm font-medium shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        active ? 'bg-amber-500 text-white' : 'bg-white text-stone-800 hover:bg-amber-100 disabled:hover:bg-white'
      } ${className}`}
    >
      <span>{children}</span>
      {reason && <span className="text-xs font-normal text-stone-500">{reason}</span>}
    </button>
  );
}

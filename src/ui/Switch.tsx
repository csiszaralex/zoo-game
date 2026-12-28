import type { ReactNode } from 'react';

/** A setting that is on or off: a row with its name and a slider whose place shows the state, not its colour alone. */
export function Switch({ on, onChange, children }: { on: boolean; onChange: (on: boolean) => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex min-h-11 w-full items-center justify-between gap-3 rounded-control bg-board px-3 py-1.5 text-left text-sm font-bold text-ink ring-1 ring-edge hover:bg-leaf-soft focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-sun"
    >
      {children}
      <span className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors motion-reduce:transition-none ${on ? 'bg-leaf' : 'bg-ink-soft'}`}>
        <span className={`size-5 rounded-full bg-white transition-transform motion-reduce:transition-none ${on ? 'translate-x-5' : ''}`} />
      </span>
    </button>
  );
}

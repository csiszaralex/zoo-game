import type { ReactNode } from 'react';

/** A full page with one card in the middle, shown instead of the game (RecoveryScreen, ErrorScreen). */
export function ScreenCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex h-screen w-screen flex-col items-center overflow-y-auto bg-mint p-6 text-ink">
      <div className="my-auto flex w-full max-w-md flex-col gap-3 rounded-board border-4 border-leaf bg-board p-5 shadow-board">
        <h1 className="text-xl font-extrabold">{title}</h1>
        {children}
      </div>
    </div>
  );
}

/** A highlighted message on a ScreenCard, read out when it appears. */
export function CardAlert({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-card bg-sun-soft p-2.5 text-sm font-semibold ring-1 ring-sun">
      {children}
    </p>
  );
}

import type { ReactNode } from 'react';

/** A bar under the HUD that stays until its matter is settled; `role` is 'alert' when it cannot wait. */
export function NoticeBar({ role, text, children }: { role: 'alert' | 'status'; text: string; children: ReactNode }) {
  return (
    <div
      role={role}
      className="pointer-events-auto mx-auto mt-2 flex w-[calc(100%-1rem)] max-w-2xl items-center gap-3 rounded-board border-4 border-sun bg-sun-soft p-2 text-sm text-ink shadow-board"
    >
      <p className="flex-1 font-semibold">{text}</p>
      {children}
    </div>
  );
}

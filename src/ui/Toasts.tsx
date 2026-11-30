import { useEffect } from 'react';
import { create } from 'zustand';
import type { GameEvent } from '../game';
import { t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';

/** How long a toast stays on screen. */
const TOAST_MS = 3000;

type Tone = 'info' | 'error';

interface Toast {
  id: number;
  text: string;
  tone: Tone;
}

interface ToastStore {
  toasts: Toast[];
}

const useToastStore = create<ToastStore>()(() => ({ toasts: [] }));
let nextToastId = 1;

/** Shows a short message. A text that is already on screen is replaced, so repeated errors do not pile up. */
export function pushToast(text: string, tone: Tone = 'info'): void {
  const id = nextToastId++;
  useToastStore.setState((s) => ({ toasts: [...s.toasts.filter((x) => x.text !== text), { id, text, tone }] }));
  setTimeout(() => {
    useToastStore.setState((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) }));
  }, TOAST_MS);
}

function eventText(e: GameEvent): string {
  switch (e.type) {
    case 'levelUp':
      return t('toast.levelUp', { level: e.level, coins: e.coins, premium: e.premium });
    case 'collected':
      return t('toast.collected', { coins: e.coins });
    case 'xpGained':
      return t('toast.xpGained', { amount: e.amount });
  }
}

/** Toast stack under the HUD: command errors (via pushToast) and the game events levelUp, collected, xpGained. */
export function Toasts() {
  const toasts = useToastStore((s) => s.toasts);
  useEffect(() => useGameStore.getState().subscribeEvents((e) => pushToast(eventText(e))), []);

  return (
    <div className="pointer-events-none absolute inset-x-0 top-20 flex flex-col items-center gap-2" aria-live="polite">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`rounded-full px-4 py-2 text-sm font-medium shadow-md ${
            toast.tone === 'error' ? 'bg-red-600 text-white' : 'bg-stone-800/90 text-white'
          }`}
        >
          {toast.text}
        </div>
      ))}
    </div>
  );
}

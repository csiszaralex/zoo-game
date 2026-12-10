import { useEffect } from 'react';
import { create } from 'zustand';
import { findAnimal, type GameEvent } from '../game';
import { defName, t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';

/** How long a toast stays on screen. */
const TOAST_MS = 3000;

type Tone = 'info' | 'error';

/** A gain that adds up while its toast is on screen: coins collected, XP earned. */
type TallyKey = 'coins' | 'xp';

interface Toast {
  id: number;
  text: string;
  tone: Tone;
  /** Set on a gain toast: what it counts and the sum shown. */
  tally?: { key: TallyKey; total: number };
}

interface ToastStore {
  toasts: Toast[];
  /**
   * How far each box hanging from the HUD (the level details, the build tool picker) reaches into the area under the
   * HUD, in px, by the box's own key; the stack moves down below the lowest.
   */
  clearances: Readonly<Record<string, number>>;
}

const useToastStore = create<ToastStore>()(() => ({ toasts: [], clearances: {} }));

/**
 * Moves the toast stack down below the HUD box `source` by `px` (0 puts it back for that box). The HUD sets it while a
 * box of its reaches into the area under the HUD, where the stack sits.
 */
export function setToastClearance(source: string, px: number): void {
  useToastStore.setState((s) => ({ clearances: { ...s.clearances, [source]: Math.max(0, px) } }));
}
let nextToastId = 1;

/** Shows a short message. A text that is already on screen is replaced, so repeated errors do not pile up. */
export function pushToast(text: string, tone: Tone = 'info'): void {
  show({ text, tone }, (x) => x.text === text);
}

/** The sum a gain toast shows: `amount` plus the total of the same kind's toast still on screen. */
export function tallyTotal(toasts: readonly Toast[], key: TallyKey, amount: number): number {
  return amount + (toasts.find((x) => x.tally?.key === key)?.tally?.total ?? 0);
}

/**
 * Shows a gain. Gains of one kind in quick succession (two shops collected, two cares) add up in one toast that stays
 * for TOAST_MS from the last one; replacing it with the same text would look as if the second click did nothing.
 */
function pushTally(key: TallyKey, amount: number): void {
  const total = tallyTotal(useToastStore.getState().toasts, key, amount);
  const text = key === 'coins' ? t('toast.collected', { coins: total }) : t('toast.xpGained', { amount: total });
  show({ text, tone: 'info', tally: { key, total } }, (x) => x.tally?.key === key);
}

/** Adds a toast for TOAST_MS, first taking off the ones it replaces. */
function show(toast: Omit<Toast, 'id'>, replaces: (x: Toast) => boolean): void {
  const id = nextToastId++;
  useToastStore.setState((s) => ({ toasts: [...s.toasts.filter((x) => !replaces(x)), { ...toast, id }] }));
  setTimeout(() => {
    useToastStore.setState((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) }));
  }, TOAST_MS);
}

/** More births than this at once (a long closed period) are summed up in one toast instead of one toast each. */
const MAX_BIRTH_TOASTS = 3;

/** Toast texts for births that came together: one per birth, or a single count when there are many. */
export function birthToasts(births: readonly Extract<GameEvent, { type: 'born' }>[]): string[] {
  if (births.length > MAX_BIRTH_TOASTS) return [t('toast.bornMany', { count: births.length })];
  return births.map((e) => t('toast.born', { name: e.name, species: defName('species', e.speciesId) }));
}

/** A toast's text for a game event, or null for an event with no toast here (levelUp has LevelUpDialog; gains are tallied). */
function eventText(e: GameEvent): string | null {
  switch (e.type) {
    case 'levelUp':
      return null;
    // Births are gathered and shown by birthToasts.
    case 'born':
      return null;
    case 'pairingFailed':
      return t('toast.pairingFailed');
    case 'grownUp':
    case 'geneTested': {
      const name = findAnimal(useGameStore.getState().state, e.animalId)?.animal.name ?? '';
      return t(e.type === 'grownUp' ? 'toast.grownUp' : 'toast.geneTested', { name });
    }
    // Gains add up in one toast (gainOf, pushTally).
    case 'collected':
    case 'xpGained':
    case 'cleaned':
      return null;
  }
}

/** The gain a game event brings, or null for an event that brings none. */
function gainOf(e: GameEvent): { key: TallyKey; amount: number } | null {
  if (e.type === 'collected') return { key: 'coins', amount: e.coins };
  if (e.type === 'xpGained') return { key: 'xp', amount: e.amount };
  if (e.type === 'cleaned') return { key: 'xp', amount: e.xp };
  return null;
}

/**
 * Toast stack at the top of the area under the HUD (below the level details box while it is open, see
 * setToastClearance): command errors (via pushToast) and the game events collected, xpGained, cleaned, born,
 * pairingFailed, grownUp and geneTested.
 */
export function Toasts() {
  const toasts = useToastStore((s) => s.toasts);
  const clearance = useToastStore((s) => Math.max(0, ...Object.values(s.clearances)));
  useEffect(() => {
    // The store hands over one batch of events synchronously, so births gathered until the next microtask came
    // together (e.g. a closed game catching up).
    let births: Extract<GameEvent, { type: 'born' }>[] = [];
    return useGameStore.getState().subscribeEvents((e) => {
      if (e.type === 'born') {
        if (births.length === 0) {
          queueMicrotask(() => {
            for (const text of birthToasts(births)) pushToast(text);
            births = [];
          });
        }
        births.push(e);
        return;
      }
      const gain = gainOf(e);
      if (gain) pushTally(gain.key, gain.amount);
      const text = eventText(e);
      if (text) pushToast(text);
    });
  }, []);

  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-2 flex flex-col items-center gap-2 px-2"
      style={clearance > 0 ? { marginTop: clearance } : undefined}
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`max-w-md rounded-full px-4 py-2 text-center text-sm font-bold text-white shadow-board ring-2 ring-white ${
            toast.tone === 'error' ? 'bg-berry' : 'bg-leaf'
          }`}
        >
          {toast.text}
        </div>
      ))}
    </div>
  );
}

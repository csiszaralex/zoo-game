import { useEffect } from 'react';
import { create } from 'zustand';
import { CARE_BONUS_FACTOR, CARE_BONUS_MS, HOUR_MS } from '../data';
import { findAnimal, type GameEvent, type HabitatObj } from '../game';
import { defName, t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';

/** How long a toast stays on screen, its exit animation included. */
export const TOAST_MS = 3000;
/** How long the exit animation of a toast plays (animate-toast-out, src/index.css), at the end of TOAST_MS. */
export const TOAST_OUT_MS = 250;

type Tone = 'info' | 'error';

/**
 * What a tally toast counts: 'coins' collected, 'xp' earned, coins from sales ('sold'), or one stock item bought
 * (`stock:<item>`).
 */
type TallyKey = string;

interface Toast {
  id: number;
  text: string;
  tone: Tone;
  /** Set on a gain toast: what it counts and the sum shown. */
  tally?: { key: TallyKey; total: number };
  /** It took the place of a toast on screen (a repeated text, a growing tally): it pulses instead of sliding in. */
  replaced?: boolean;
  /** Its exit animation plays (the last TOAST_OUT_MS of TOAST_MS). */
  leaving?: boolean;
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

/** The toasts on screen, oldest first. */
export function shownToasts(): readonly Toast[] {
  return useToastStore.getState().toasts;
}

/** Shows a short message. A text that is already on screen is replaced, so repeated errors do not pile up. */
export function pushToast(text: string, tone: Tone = 'info'): void {
  show({ text, tone }, (x) => x.text === text);
}

/** The sum a gain toast shows: `amount` plus the total of the same kind's toast still on screen. */
export function tallyTotal(toasts: readonly Toast[], key: TallyKey, amount: number): number {
  return amount + (toasts.find((x) => x.tally?.key === key)?.tally?.total ?? 0);
}

/** A game event that adds up in one toast: what it counts, how much this event brings, and the text of a total. */
export interface Tally {
  key: TallyKey;
  amount: number;
  text: (total: number) => string;
}

/**
 * Shows a tally. Events of one kind in quick succession (two shops collected, two cares, a row of paths sold) add up
 * in one toast that stays for TOAST_MS from the last one; replacing it with the same text would look as if the second
 * click did nothing.
 */
function pushTally({ key, amount, text }: Tally): void {
  const total = tallyTotal(useToastStore.getState().toasts, key, amount);
  show({ text: text(total), tone: 'info', tally: { key, total } }, (x) => x.tally?.key === key);
}

/** Adds a toast for TOAST_MS, first taking off the ones it replaces; it starts leaving TOAST_OUT_MS before the end. */
function show(toast: Omit<Toast, 'id'>, replaces: (x: Toast) => boolean): void {
  const id = nextToastId++;
  useToastStore.setState((s) => {
    const kept = s.toasts.filter((x) => !replaces(x));
    return { toasts: [...kept, { ...toast, id, replaced: kept.length < s.toasts.length }] };
  });
  setTimeout(() => {
    useToastStore.setState((s) => ({ toasts: s.toasts.map((x) => (x.id === id ? { ...x, leaving: true } : x)) }));
  }, TOAST_MS - TOAST_OUT_MS);
  setTimeout(() => {
    useToastStore.setState((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) }));
  }, TOAST_MS);
}

/** The animation of a toast: sliding in, a pulse when it replaced one, sliding out; none with reduced motion. */
function toastAnimation(toast: Toast): string {
  if (toast.leaving) return 'animate-toast-out';
  return toast.replaced ? 'animate-bump' : 'animate-toast-in';
}

/** More births than this at once (a long closed period) are summed up in one toast instead of one toast each. */
const MAX_BIRTH_TOASTS = 3;

/** Toast texts for births that came together: one per birth, or a single count when there are many. */
export function birthToasts(births: readonly Extract<GameEvent, { type: 'born' }>[]): string[] {
  if (births.length > MAX_BIRTH_TOASTS) return [t('toast.bornMany', { count: births.length })];
  return births.map((e) => t('toast.born', { name: e.name, species: defName('species', e.speciesId) }));
}

/** A toast's text for a game event, or null for an event with no toast here (levelUp has LevelUpDialog; tallyOf adds up the rest). */
export function eventText(e: GameEvent): string | null {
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
    case 'animalBought':
      return t('toast.animalBought', { name: e.name, species: defName('species', e.speciesId) });
    // These add up in one toast (tallyOf, pushTally).
    case 'collected':
    case 'xpGained':
    case 'cleaned':
    case 'sold':
    case 'stockBought':
      return null;
    case 'careBonus': {
      const habitat = useGameStore.getState().state.objects.find((o): o is HabitatObj => o.id === e.habitatId && o.kind === 'habitat');
      return t('toast.careBonus', {
        habitat: habitat ? defName('habitat', habitat.defId) : '',
        hours: CARE_BONUS_MS / HOUR_MS,
        pct: Math.round((CARE_BONUS_FACTOR - 1) * 100),
      });
    }
  }
}

const coinsText = (total: number) => t('toast.collected', { coins: total });
const xpText = (total: number) => t('toast.xpGained', { amount: total });
const soldText = (total: number) => t('toast.sold', { coins: total });

/** The tally a game event adds to, or null for an event that is not added up. */
export function tallyOf(e: GameEvent): Tally | null {
  switch (e.type) {
    case 'collected':
      return { key: 'coins', amount: e.coins, text: coinsText };
    case 'xpGained':
      return { key: 'xp', amount: e.amount, text: xpText };
    case 'cleaned':
      return { key: 'xp', amount: e.xp, text: xpText };
    case 'sold':
      return { key: 'sold', amount: e.coins, text: soldText };
    case 'stockBought': {
      const item = defName('stock', e.item).toLocaleLowerCase('hu');
      return { key: `stock:${e.item}`, amount: e.amount, text: (total) => t('toast.stockBought', { amount: total, item }) };
    }
    case 'levelUp':
    case 'born':
    case 'pairingFailed':
    case 'grownUp':
    case 'geneTested':
    case 'animalBought':
    case 'careBonus':
      return null;
  }
}

/**
 * Toast stack at the top of the area under the HUD (below the level details box while it is open, see
 * setToastClearance): command errors (via pushToast) and the game events collected, xpGained, cleaned, sold,
 * stockBought, animalBought, born, pairingFailed, grownUp, geneTested and careBonus.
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
      const tally = tallyOf(e);
      if (tally) pushTally(tally);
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
          className={`max-w-md rounded-full px-4 py-2 text-center text-sm font-bold text-white shadow-board ring-2 ring-white motion-reduce:animate-none ${
            toast.tone === 'error' ? 'bg-berry' : 'bg-leaf'
          } ${toastAnimation(toast)}`}
          style={toast.leaving ? { animationDuration: `${TOAST_OUT_MS}ms` } : undefined}
        >
          {toast.text}
        </div>
      ))}
    </div>
  );
}

import { useEffect } from 'react';
import { create } from 'zustand';
import { CARE_BONUS_MS, HOUR_MS } from '../data';
import { findAnimal, parkRules, type GameEvent, type HabitatObj, type Sale } from '../game';
import { defName, t } from '../i18n/t';
import { playCue } from '../sound/player';
import { useGameStore } from '../store/gameStore';
import { Button } from './Button';
import { isCelebratedCub } from './celebration';
import { useDialogStore } from './dialogs';
import { goalTitle } from './goals';
import { habitatName } from './habitatName';
import { characterVars } from './variantName';
import { isAwayNews } from './whileAway';
import { Sign } from './Sign';

/** How long a toast stays on screen, its exit animation included. */
export const TOAST_MS = 3000;
/** How long a toast with an undo button stays: the player has to notice the mistake and reach the button. */
export const UNDO_TOAST_MS = 8000;
/** How long the exit animation of a toast plays (animate-toast-out, src/index.css), at the end of its time. */
export const TOAST_OUT_MS = 250;

type Tone = 'info' | 'error';

/**
 * What a tally toast counts: 'coins' collected, coins given back for undone sales ('undone'), or one stock item
 * bought (`stock:<item>`).
 */
type TallyKey = string;

interface Toast {
  id: number;
  text: string;
  tone: Tone;
  /** How long it stays. */
  ms: number;
  /** Set on a gain toast: what it counts and the sum shown. */
  tally?: { key: TallyKey; total: number };
  /** Set on the sales toast: the sales it sums up, oldest first; its button takes back the last one. */
  sales?: readonly Sale[];
  /** It took the place of a toast on screen (a repeated text, a growing tally): it pulses instead of sliding in. */
  replaced?: boolean;
  /** Its exit animation plays (the last TOAST_OUT_MS of its time). */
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

/** Shows a short message, an error with its sound. A text that is already on screen is replaced, so repeated errors do not pile up. */
export function pushToast(text: string, tone: Tone = 'info'): void {
  if (tone === 'error') playCue({ effect: 'error' });
  show({ text, tone }, (x) => x.text === text);
}

/** The sum a gain toast shows: `amount` plus the total of the same kind's toast still on screen. */
export function tallyTotal(toasts: readonly Omit<Toast, 'ms'>[], key: TallyKey, amount: number): number {
  return amount + (toasts.find((x) => x.tally?.key === key)?.tally?.total ?? 0);
}

/** A game event that adds up in one toast: what it counts, how much this event brings, and the text of a total. */
export interface Tally {
  key: TallyKey;
  amount: number;
  text: (total: number) => string;
}

/**
 * Shows a tally. Events of one kind in quick succession (two shops collected) add up
 * in one toast that stays for TOAST_MS from the last one; replacing it with the same text would look as if the second
 * click did nothing.
 */
function pushTally({ key, amount, text }: Tally): void {
  const total = tallyTotal(useToastStore.getState().toasts, key, amount);
  show({ text: text(total), tone: 'info', tally: { key, total } }, (x) => x.tally?.key === key);
}

const isSalesToast = (x: Toast): boolean => x.sales !== undefined;

/** The sales the toast on screen can take back, oldest first. */
function undoableSales(): readonly Sale[] {
  return useToastStore.getState().toasts.find(isSalesToast)?.sales ?? [];
}

/** A golden statue or a birthday cake pays nothing, so its sale is not told in coins. */
const isTrophySale = (s: Sale): boolean => s.kind === 'object' && (s.object.kind === 'trophy' || s.object.kind === 'birthday');

/** Shows what `sales` paid together, with the undo button, for UNDO_TOAST_MS. */
function showSales(sales: readonly Sale[]): void {
  const coins = sales.reduce((sum, s) => sum + s.coins, 0);
  show({ text: sales.every(isTrophySale) ? t('toast.trophySold') : t('toast.sold', { coins }), tone: 'info', sales }, isSalesToast, UNDO_TOAST_MS);
}

/** Adds a sale to the sales toast: sales in quick succession are summed up in it and taken back one by one. */
export function pushSale(sale: Sale): void {
  showSales([...undoableSales(), sale]);
}

/**
 * Takes back the last sale of the sales toast; the rest stays in it with a new UNDO_TOAST_MS. A refused undo (its place
 * is taken, the coins are spent) shows why and leaves the toast.
 */
export function undoLastSale(): void {
  const sales = undoableSales();
  const last = sales.at(-1);
  if (!last) return;
  const result = useGameStore.getState().dispatch({ type: 'undoSale', sale: last });
  if (!result.ok) {
    pushToast(t(`error.${result.error}`), 'error');
    return;
  }
  if (sales.length > 1) showSales(sales.slice(0, -1));
  else forgetSales();
  if (isTrophySale(last)) pushToast(t('toast.trophyUndone'));
  else pushTally({ key: 'undone', amount: last.coins, text: (total) => t('toast.undone', { coins: total }) });
}

/** Takes the sales toast off: its sales belong to a game that an imported save replaced, or are all taken back. */
export function forgetSales(): void {
  useToastStore.setState((s) => ({ toasts: s.toasts.filter((x) => !isSalesToast(x)) }));
}

/** What ends the toasts on screen, by their id. */
const endings = new Map<number, ReturnType<typeof setTimeout>[]>();

function stopTime({ id }: Toast): void {
  endings.get(id)?.forEach(clearTimeout);
  endings.delete(id);
}

/** Starts a toast's time from the beginning; it starts leaving TOAST_OUT_MS before the end. */
function startTime(toast: Toast): void {
  const { id, ms } = toast;
  stopTime(toast);
  endings.set(id, [
    setTimeout(() => {
      useToastStore.setState((s) => ({ toasts: s.toasts.map((x) => (x.id === id ? { ...x, leaving: true } : x)) }));
    }, ms - TOAST_OUT_MS),
    setTimeout(() => {
      endings.delete(id);
      useToastStore.setState((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) }));
    }, ms),
  ]);
}

/** Whether a dialog covers the page: the toasts wait behind it, unseen, and start their time when it is gone. */
const isCovered = (): boolean => useDialogStore.getState().wanting.length > 0;

useDialogStore.subscribe((s, before) => {
  const covered = s.wanting.length > 0;
  if (covered === before.wanting.length > 0) return;
  if (covered) useToastStore.setState(({ toasts }) => ({ toasts: toasts.map((x) => ({ ...x, leaving: false })) }));
  useToastStore.getState().toasts.forEach(covered ? stopTime : startTime);
});

/** Adds a toast for `ms`, first taking off the ones it replaces. */
function show(toast: Omit<Toast, 'id' | 'ms'>, replaces: (x: Toast) => boolean, ms: number = TOAST_MS): void {
  const { toasts } = useToastStore.getState();
  toasts.filter(replaces).forEach(stopTime);
  const kept = toasts.filter((x) => !replaces(x));
  const added: Toast = { ...toast, ms, id: nextToastId++, replaced: kept.length < toasts.length };
  useToastStore.setState({ toasts: [...kept, added] });
  if (!isCovered()) startTime(added);
}

/** The animation of a toast: sliding in, a pulse when it replaced one, sliding out; none with reduced motion. */
function toastAnimation(toast: Toast): string {
  if (toast.leaving) return 'animate-toast-out';
  return toast.replaced ? 'animate-bump' : 'animate-toast-in';
}

/** More births or failed pairings than this at once (a long closed period) are summed up in one toast instead of one toast each. */
const MAX_PAIRING_TOASTS = 3;

/** Toast texts for births that came together: one per birth, or a single count when there are many. */
export function birthToasts(births: readonly Extract<GameEvent, { type: 'born' }>[]): string[] {
  if (births.length > MAX_PAIRING_TOASTS) return [t('toast.bornMany', { count: births.length })];
  const { state } = useGameStore.getState();
  return births.flatMap((e) => {
    const cub = findAnimal(state, e.animalId)?.animal;
    return cub ? [t('toast.born', { name: e.name, ...characterVars(cub) })] : [];
  });
}

/** Toast texts for pairings that failed together: one per habitat, or a single count when there are many. */
export function failedPairingToasts(failed: readonly Extract<GameEvent, { type: 'pairingFailed' }>[]): string[] {
  if (failed.length > MAX_PAIRING_TOASTS) return [t('toast.pairingFailedMany', { count: failed.length })];
  return failed.map((e) => t(e.premium ? 'toast.pairingFailedBack' : 'toast.pairingFailed', { habitat: habitatNameOf(e.habitatId), premium: e.premium ?? 0 }));
}

/** The name of habitat `id` as it stands now (habitatName). */
function habitatNameOf(id: number): string {
  const habitat = useGameStore.getState().state.objects.find((o): o is HabitatObj => o.id === id && o.kind === 'habitat');
  return habitat ? habitatName(habitat) : '';
}

/** A toast's text for a game event, or null for an event with no toast here (levelUp has LevelUpDialog; tallyOf adds up the rest). */
export function eventText(e: GameEvent): string | null {
  switch (e.type) {
    case 'levelUp':
      return null;
    // These are gathered and shown by birthToasts and failedPairingToasts.
    case 'born':
    case 'pairingFailed':
      return null;
    case 'grownUp':
    case 'geneTested': {
      const name = findAnimal(useGameStore.getState().state, e.animalId)?.animal.name ?? '';
      return t(e.type === 'grownUp' ? 'toast.grownUp' : 'toast.geneTested', { name });
    }
    case 'animalBought': {
      const animal = findAnimal(useGameStore.getState().state, e.animalId)?.animal;
      return animal ? t('toast.animalBought', { name: e.name, ...characterVars(animal) }) : null;
    }
    case 'stockFilled':
      return t('toast.stockFilled');
    case 'areaBought':
      return t('toast.areaBought', { area: defName('area', e.area) });
    // These add up in one toast (tallyOf, pushTally; a sale in pushSale).
    case 'collected':
    case 'sold':
    case 'stockBought':
      return null;
    // The panel tells what a card hid (SafariPanel).
    case 'safariCard':
    // Their XP floats up where it was earned (gainAnchor).
    case 'xpGained':
    case 'cleaned':
      return null;
    case 'firstStep': {
      const vars = { step: t(`firstStep.${e.step}`), coins: e.coins, premium: e.premium };
      return t(e.premium > 0 ? 'toast.firstStepLast' : 'toast.firstStep', vars);
    }
    case 'goalDone': {
      const vars = { goal: goalTitle(e.goal), coins: e.coins, premium: e.premium };
      return t(e.premium > 0 ? 'toast.goalPremium' : 'toast.goal', vars);
    }
    case 'careBonus':
      return t('toast.careBonus', {
        habitat: habitatNameOf(e.habitatId),
        hours: CARE_BONUS_MS / HOUR_MS,
        pct: Math.round((parkRules(useGameStore.getState().state).careBonusFactor - 1) * 100),
      });
  }
}

const coinsText = (total: number) => t('toast.collected', { coins: total });

/** The tally a game event adds to, or null for an event that is not added up here (sales have pushSale, XP floats up on the map: gainAnchor). */
export function tallyOf(e: GameEvent): Tally | null {
  switch (e.type) {
    case 'collected':
      return { key: 'coins', amount: e.coins, text: coinsText };
    case 'stockBought': {
      const item = defName('stock', e.item).toLocaleLowerCase('hu');
      return { key: `stock:${e.item}`, amount: e.amount, text: (total) => t('toast.stockBought', { amount: total, item }) };
    }
    case 'xpGained':
    case 'cleaned':
    case 'sold':
    case 'levelUp':
    case 'born':
    case 'pairingFailed':
    case 'grownUp':
    case 'geneTested':
    case 'animalBought':
    case 'areaBought':
    case 'stockFilled':
    case 'careBonus':
    case 'firstStep':
    case 'goalDone':
    case 'safariCard':
      return null;
  }
}

/**
 * Toast stack at the top of the area under the HUD (below the level details box while it is open, see
 * setToastClearance): command errors (via pushToast) and the game events collected, sold,
 * stockBought, stockFilled, animalBought, areaBought, born, pairingFailed, grownUp, geneTested, careBonus, firstStep and goalDone. The stack lets clicks through to
 * the map; only the sales toast's undo button takes them. While a dialog is open they wait (isCovered).
 */
export function Toasts() {
  const waiting = useToastStore((s) => s.toasts);
  const covered = useDialogStore((s) => s.wanting.length > 0);
  const toasts = covered ? [] : waiting;
  const clearance = useToastStore((s) => Math.max(0, ...Object.values(s.clearances)));
  useEffect(() => {
    // The store hands over one batch of events synchronously, so births and failed pairings gathered until the next
    // microtask came together (e.g. a closed game catching up).
    let births: Extract<GameEvent, { type: 'born' }>[] = [];
    let failed: Extract<GameEvent, { type: 'pairingFailed' }>[] = [];
    return useGameStore.getState().subscribeEvents((e) => {
      // The card that greets a returning player tells these.
      if (isAwayNews(e) && useGameStore.getState().away?.events.includes(e)) return;
      if (e.type === 'born' || e.type === 'pairingFailed') {
        if (births.length + failed.length === 0) {
          queueMicrotask(() => {
            for (const text of [...birthToasts(births.filter((b) => !isCelebratedCub(b.animalId))), ...failedPairingToasts(failed)]) pushToast(text);
            births = [];
            failed = [];
          });
        }
        if (e.type === 'born') births.push(e);
        else failed.push(e);
        return;
      }
      if (e.type === 'sold') pushSale(e.sale);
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
          className={`flex max-w-md items-center gap-3 rounded-full py-2 ${toast.sales ? 'pl-4 pr-2' : 'px-4'} text-center text-sm font-bold text-white shadow-board ring-2 ring-white motion-reduce:animate-none ${
            toast.tone === 'error' ? 'bg-berry' : 'bg-leaf'
          } ${toastAnimation(toast)}`}
          style={toast.leaving ? { animationDuration: `${TOAST_OUT_MS}ms` } : undefined}
        >
          <Sign bad={toast.tone === 'error'} />
          {toast.text}
          {toast.sales && !toast.leaving && (
            <span className="pointer-events-auto">
              <Button onClick={undoLastSale}>
                {toast.sales.length > 1 ? t('toast.undoMany', { count: toast.sales.length }) : t('toast.undo')}
              </Button>
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

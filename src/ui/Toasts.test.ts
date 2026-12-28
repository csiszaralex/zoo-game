import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CARE_BONUS_FACTOR, CARE_BONUS_MS, HOUR_MS } from '../data';
import { createNewGame, personalityOf, type GameEvent, type Sale } from '../game';
import { testAnimal, testHabitat, testPath } from '../game/testAnimal';
import { t } from '../i18n/t';
import { initGameStore, useGameStore } from '../store/gameStore';
import { useDialogStore } from './dialogs';
import { birthToasts, eventText, failedPairingToasts, forgetSales, pushSale, pushToast, shownToasts, tallyOf, tallyTotal, TOAST_MS, TOAST_OUT_MS, undoLastSale, UNDO_TOAST_MS } from './Toasts';

const born = (animalId: number): Extract<GameEvent, { type: 'born' }> => ({ type: 'born', habitatId: 1, animalId, speciesId: 'zebra', name: `Z${animalId}`, xp: 0 });

describe('birthToasts', () => {
  it('names up to three births one by one and sums up more in a single toast', () => {
    const cubs = [testAnimal(1, 'zebra', 'f'), testAnimal(2, 'zebra', 'm')];
    useGameStore.setState({ state: { ...createNewGame(0, 'test', 1), objects: [testHabitat(1, cubs)] } });
    const kinds = cubs.map((c) => t(`personality.${personalityOf(c)}`));
    expect(birthToasts([born(1), born(2)])).toEqual([`Új kölyök született: Z1, egy ${kinds[0]} zebra.`, `Új kölyök született: Z2, egy ${kinds[1]} zebra.`]);
    expect(birthToasts([born(1), born(2), born(3), born(4)])).toEqual(['4 új kölyök született.']);
    expect(birthToasts([])).toEqual([]);
  });
});

describe('failedPairingToasts', () => {
  const failed = (habitatId: number) => ({ type: 'pairingFailed', habitatId }) as const;

  it('names the habitat of each, and only counts them when many come together', () => {
    useGameStore.setState({ state: { ...createNewGame(0, 'test', 1), objects: [testHabitat(1, [testAnimal(1, 'fox', 'm')], { defId: 'meadow' })] } });
    expect(failedPairingToasts([failed(1)])).toEqual(['Rét, rókák: a párosítás most nem sikerült.']);
    expect(failedPairingToasts([1, 2, 3, 4].map(failed))).toEqual(['4 párosítás most nem sikerült.']);
    expect(failedPairingToasts([])).toEqual([]);
  });
});

describe('tallyTotal', () => {
  it('adds a gain to the tally of the same kind still on screen', () => {
    const shown = [
      { id: 1, text: '+300 érme begyűjtve.', tone: 'info' as const, tally: { key: 'coins' as const, total: 300 } },
      { id: 2, text: 'Visszavonva: −5 érme.', tone: 'info' as const, tally: { key: 'undone' as const, total: 5 } },
    ];
    expect(tallyTotal(shown, 'coins', 300)).toBe(600);
    expect(tallyTotal(shown, 'undone', 5)).toBe(10);
  });

  it('starts from the gain when no tally of that kind is on screen', () => {
    expect(tallyTotal([{ id: 1, text: 'Hiba', tone: 'error' }], 'coins', 50)).toBe(50);
  });
});

describe('tallyOf', () => {
  it('adds up stock purchases per item', () => {
    const meat = tallyOf({ type: 'stockBought', item: 'meat', amount: 10 });
    const fish = tallyOf({ type: 'stockBought', item: 'fish', amount: 10 });
    expect(meat?.amount).toBe(10);
    expect(meat?.key).not.toBe(fish?.key);
    expect(meat?.text(20)).toBe('+20 hús a készletben.');
  });

  it('adds up collected coins, and leaves XP to the map, where it floats up', () => {
    expect(tallyOf({ type: 'collected', target: 'main', coins: 300 })?.text(600)).toBe('+600 érme begyűjtve.');
    expect(tallyOf({ type: 'xpGained', amount: 5, habitatId: 1, care: 'feed' })).toBeNull();
    expect(tallyOf({ type: 'cleaned', id: 1, xp: 2 })).toBeNull();
    expect(tallyOf({ type: 'pairingFailed', habitatId: 1 })).toBeNull();
  });
});

describe('taking sales back', () => {
  const path = (id: number, coins: number): Sale => ({ kind: 'object', object: testPath(id, id, 0), coins, shopTiles: 0 });
  const texts = () => shownToasts().map((x) => x.text);
  beforeEach(() => {
    vi.useFakeTimers();
    initGameStore({ ...createNewGame(0, 'p1', 1), coins: 100 }, { schedule: () => {}, flush: () => Promise.resolve(), cancel: () => {} });
  });
  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it('sums sales up in one toast and takes them back one by one, the last first', () => {
    pushSale(path(1, 20));
    pushSale(path(2, 25));
    expect(texts()).toEqual(['Eladva: +45 érme.']);
    undoLastSale();
    expect(useGameStore.getState().state.objects.map((o) => o.id)).toEqual([2]);
    expect(texts()).toEqual(['Eladva: +20 érme.', 'Visszavonva: −25 érme.']);
    undoLastSale();
    expect(useGameStore.getState().state).toMatchObject({ coins: 55, objects: [{ id: 1 }, { id: 2 }] });
    expect(texts()).toEqual(['Visszavonva: −45 érme.']);
    undoLastSale();
    expect(useGameStore.getState().state.coins).toBe(55);
  });

  it('a refused undo says why and keeps the sale, so it can be tried again', () => {
    pushSale(path(1, 500));
    undoLastSale();
    expect(texts()).toEqual(['Eladva: +500 érme.', 'Nincs elég érméd.']);
  });

  it('stays longer than a plain toast, and goes when another save is loaded', () => {
    pushSale(path(1, 20));
    vi.advanceTimersByTime(TOAST_MS + 1);
    expect(texts()).toEqual(['Eladva: +20 érme.']);
    vi.advanceTimersByTime(UNDO_TOAST_MS - TOAST_MS);
    expect(texts()).toEqual([]);
    pushSale(path(1, 20));
    forgetSales();
    expect(texts()).toEqual([]);
  });
});

describe('toast lifetime', () => {
  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it('starts leaving TOAST_OUT_MS before it is taken off, so the exit animation has time to play', () => {
    vi.useFakeTimers();
    pushToast('Első');
    const first = () => shownToasts().find((x) => x.text === 'Első');
    expect(first()?.leaving).toBeFalsy();
    vi.advanceTimersByTime(TOAST_MS - TOAST_OUT_MS);
    expect(first()?.leaving).toBe(true);
    vi.advanceTimersByTime(TOAST_OUT_MS);
    expect(first()).toBeUndefined();
  });

  it('marks a toast that replaced one on screen, so it does not slide in again', () => {
    vi.useFakeTimers();
    pushToast('Ugyanaz');
    expect(shownToasts().find((x) => x.text === 'Ugyanaz')?.replaced).toBeFalsy();
    pushToast('Ugyanaz');
    const shown = shownToasts().filter((x) => x.text === 'Ugyanaz');
    expect(shown).toHaveLength(1);
    expect(shown[0]?.replaced).toBe(true);
  });
});

describe('careBonus event', () => {
  const event: GameEvent = { type: 'careBonus', habitatId: 7, until: 1_000 };

  it('names the habitat with its species, the hours and the percentage from the balance constants', () => {
    const habitat = testHabitat(7, [testAnimal(1, 'zebra', 'f')]);
    useGameStore.setState({ state: { ...createNewGame(0, 'test', 1), objects: [habitat] } });
    expect(eventText(event)).toBe(
      t('toast.careBonus', {
        habitat: 'Szavanna, zebrák',
        hours: CARE_BONUS_MS / HOUR_MS,
        pct: Math.round((CARE_BONUS_FACTOR - 1) * 100),
      }),
    );
  });

  it('is not added up in a tally', () => {
    expect(tallyOf(event)).toBeNull();
  });
});

describe('toasts behind a dialog', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.advanceTimersByTime(UNDO_TOAST_MS);
    vi.useRealTimers();
  });

  it('wait until it is closed, and only then does their time start', () => {
    pushToast('before');
    vi.advanceTimersByTime(TOAST_MS - TOAST_OUT_MS);
    expect(shownToasts()[0]?.leaving).toBe(true);
    useDialogStore.setState({ wanting: ['level-up'] });
    pushToast('during');
    vi.advanceTimersByTime(10 * TOAST_MS);
    expect(shownToasts().map((x) => x.text)).toEqual(['before', 'during']);
    expect(shownToasts()[0]?.leaving).toBe(false);
    // The next dialog in line does not let them out.
    useDialogStore.setState({ wanting: ['celebration'] });
    vi.advanceTimersByTime(TOAST_MS);
    expect(shownToasts()).toHaveLength(2);
    useDialogStore.setState({ wanting: [] });
    vi.advanceTimersByTime(TOAST_MS - 1);
    expect(shownToasts()).toHaveLength(2);
    vi.advanceTimersByTime(1);
    expect(shownToasts()).toEqual([]);
  });
});

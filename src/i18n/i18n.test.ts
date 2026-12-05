import { describe, expect, it } from 'vitest';
import { ALL_DECORATIONS, ALL_HABITATS, ALL_SHOPS, ALL_SPECIES, ALL_STOCK } from '../data';
import { COMMAND_ERRORS } from '../game';
import { hu } from './hu';
import { defName, t, type DefKind } from './t';

const dict: Record<string, string> = hu;

describe('hu', () => {
  it('every species, habitat, shop, decoration and stock id has a hu name', () => {
    const ids: Array<[DefKind, string]> = [
      ...ALL_SPECIES.map((d) => ['species', d.id] as [DefKind, string]),
      ...ALL_HABITATS.map((d) => ['habitat', d.id] as [DefKind, string]),
      ...ALL_SHOPS.map((d) => ['shop', d.id] as [DefKind, string]),
      ...ALL_DECORATIONS.map((d) => ['decor', d.id] as [DefKind, string]),
      ...ALL_STOCK.map((d) => ['stock', d.id] as [DefKind, string]),
    ];
    for (const [kind, id] of ids) {
      const key = `${kind}.${id}`;
      expect(dict[key], key).toBeTruthy();
      expect(defName(kind, id)).toBe(dict[key]);
    }
  });

  it('every CommandError has a hu message', () => {
    for (const e of COMMAND_ERRORS) expect(dict[`error.${e}`], e).toBeTruthy();
  });

  it('settings.credits names the lion model and its licence', () => {
    expect(hu['settings.credits']).toBe('Oroszlán modell: Meshy, CC BY 4.0');
  });

  it('t replaces {vars}', () => {
    expect(t('toast.levelUp', { level: 4, coins: 125, premium: 3 })).toBe(
      'Szintlépés! 4. szint, jutalom: 125 érme és 3 prémium.',
    );
  });
});

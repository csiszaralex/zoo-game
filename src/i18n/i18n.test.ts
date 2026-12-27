import { describe, expect, it } from 'vitest';
import { ALL_DECORATIONS, ALL_HABITATS, ALL_SHOPS, ALL_SPECIES, ALL_STOCK, EQUIPMENT_KINDS } from '../data';
import { COMMAND_ERRORS } from '../game';
import { FACTS } from './facts';
import { hu } from './hu';
import { defName, t, type DefKind } from './t';

const dict: Record<string, string> = hu;

describe('hu', () => {
  it('every species (in the plural too), habitat, shop, decoration, stock and equipment id has a hu name', () => {
    const ids: Array<[DefKind, string]> = [
      ...ALL_SPECIES.map((d) => ['species', d.id] as [DefKind, string]),
      ...ALL_SPECIES.map((d) => ['speciesMany', d.id] as [DefKind, string]),
      ...ALL_HABITATS.map((d) => ['habitat', d.id] as [DefKind, string]),
      ...ALL_SHOPS.map((d) => ['shop', d.id] as [DefKind, string]),
      ...ALL_DECORATIONS.map((d) => ['decor', d.id] as [DefKind, string]),
      ...ALL_STOCK.map((d) => ['stock', d.id] as [DefKind, string]),
      ...EQUIPMENT_KINDS.map((id) => ['equipment', id] as [DefKind, string]),
      ['feature', 'safari'],
      ['feature', 'trait'],
    ];
    for (const [kind, id] of ids) {
      const key = `${kind}.${id}`;
      expect(dict[key], key).toBeTruthy();
      expect(defName(kind, id)).toBe(dict[key]);
    }
  });

  it('every species has two or three facts in the animal book, each with its source', () => {
    expect(Object.keys(FACTS).sort()).toEqual(ALL_SPECIES.map((s) => s.id).sort());
    for (const [id, facts] of Object.entries(FACTS)) {
      expect([2, 3], id).toContain(facts.length);
      for (const f of facts) expect([f.text.length > 0, f.source.startsWith('https://')], f.text).toEqual([true, true]);
    }
  });

  it('every CommandError has a hu message', () => {
    for (const e of COMMAND_ERRORS) expect(dict[`error.${e}`], e).toBeTruthy();
  });

  // The models' sources and licences are in public/models/LICENSES.md; none of them requires attribution any more.
  it('settings.credits names the sources of the models', () => {
    expect(hu['settings.credits']).toContain('Meshy');
    expect(hu['settings.credits']).toContain('Kenney (CC0)');
  });

  it('t replaces {vars}', () => {
    expect(t('hud.xp', { xp: 40, next: 125 })).toBe('40 / 125 XP');
  });
});

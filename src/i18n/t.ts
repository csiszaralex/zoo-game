import { hu } from './hu';

export type HuKey = keyof typeof hu;

/** Prefix of a definition's name key in hu: `species.zebra`, `decor.rock`, ...; speciesMany is a species' plural, for use inside a sentence. */
export type DefKind = 'species' | 'speciesMany' | 'habitat' | 'shop' | 'decor' | 'stock' | 'centre' | 'centreSlot' | 'storage' | 'path' | 'trophy' | 'birthday' | 'equipment' | 'area' | 'feature';

const numberFormat = new Intl.NumberFormat('hu-HU');
const dict: Readonly<Record<string, string>> = hu;

/** A number in the hu-HU format, as t() writes numeric vars. */
export function formatNumber(n: number): string {
  return numberFormat.format(n);
}

const dateFormat = new Intl.DateTimeFormat('hu-HU', { dateStyle: 'medium' });

/** A moment's day in the player's time zone: "2026. dec. 25.". */
export function formatDate(ms: number): string {
  return dateFormat.format(ms);
}

/** The text of `key` with every `{name}` replaced by vars.name; numbers are formatted for hu-HU. Unknown vars stay as written. */
export function t(key: HuKey, vars?: Record<string, string | number>): string {
  const text: string = hu[key];
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => {
    const v = vars[name];
    if (v === undefined) return match;
    return typeof v === 'number' ? formatNumber(v) : v;
  });
}

/** Display name of a catalog definition; falls back to the id (src/i18n/i18n.test.ts checks every id has a name). */
export function defName(kind: DefKind, id: string): string {
  // A golden statue is named after its species: "Arany róka".
  if (kind === 'trophy') return t('trophy.name', { species: defName('species', id).toLocaleLowerCase('hu') });
  if (kind === 'birthday') return t('birthday.name', { year: id });
  return dict[`${kind}.${id}`] ?? id;
}

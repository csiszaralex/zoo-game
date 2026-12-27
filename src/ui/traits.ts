import { BASE_RULES, HOUR_MS, TRAIT_RULES, type TraitId } from '../data';
import { t } from '../i18n/t';
import { durationText } from './animalInfo';
import type { IconName } from './icons';

export const TRAIT_ICON: Readonly<Record<TraitId, IconName>> = {
  night: 'moon',
  family: 'paw',
  caring: 'care-cuddle',
  research: 'centre',
  colourful: 'heart',
  explorer: 'jeep',
  market: 'coin',
  decorated: 'tree',
  scenic: 'leaf',
};

const percent = (share: number) => Math.round(share * 100);

/** What a trait does, with the number of a park without it beside its own. */
export function traitText(id: TraitId): string {
  const rules = { ...BASE_RULES, ...TRAIT_RULES[id] };
  const key = `trait.${id}.text` as const;
  switch (id) {
    case 'night':
      return t(key, { hours: rules.mainCapExtraMs / HOUR_MS });
    case 'family':
      return t(key, { rate: rules.cubRate, base: BASE_RULES.cubRate });
    case 'caring':
      return t(key, { pct: percent(rules.careBonusFactor - 1), base: percent(BASE_RULES.careBonusFactor - 1) });
    case 'research':
      return t(key, { fee: percent(rules.geneTestFeeRate), feeBase: percent(BASE_RULES.geneTestFeeRate), time: durationText(rules.geneTestMs), timeBase: durationText(BASE_RULES.geneTestMs) });
    case 'colourful':
      return t(key, { rate: rules.variantRate, base: BASE_RULES.variantRate });
    case 'explorer':
      return t(key, { fuel: rules.safariFuel, base: BASE_RULES.safariFuel });
    case 'market':
      return t(key, { hours: rules.shopCapMs / HOUR_MS, base: BASE_RULES.shopCapMs / HOUR_MS });
    case 'decorated':
      return t(key, { pct: percent(rules.decorRate - 1) });
    case 'scenic':
      return t(key, { pct: percent(rules.landscapeBonus), base: percent(BASE_RULES.landscapeBonus) });
  }
}

import { personalityOf, variantOf, type Animal } from '../game';
import { defName, t, type HuKey } from '../i18n/t';

/** A colour variant's name (gene id) as a heading: "Ezüstróka". */
export function variantName(geneId: string): string {
  const name = t(`gene.${geneId}` as HuKey);
  return name.charAt(0).toLocaleUpperCase('hu') + name.slice(1);
}

/** An animal inside a sentence, after "egy": its personality and what it is, "kíváncsi ezüstróka". */
export const characterVars = (a: Animal) => ({ personality: t(`personality.${personalityOf(a)}`), species: kindName(a).toLocaleLowerCase('hu') });

/** What an animal is: the colour variant it shows, else its species. */
export function kindName(a: Animal): string {
  const variant = variantOf(a);
  return variant ? variantName(variant) : defName('species', a.speciesId);
}

import type { HabitatObj } from '../game';
import { defName } from '../i18n/t';

/** A habitat's name with who lives in it, "Rét, rókák", so several of one type can be told apart; an empty one is just "Rét". */
export function habitatName(h: HabitatObj): string {
  const type = defName('habitat', h.defId);
  const first = h.animals[0];
  return first ? `${type}, ${defName('speciesMany', first.speciesId)}` : type;
}

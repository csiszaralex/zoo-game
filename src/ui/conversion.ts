import { getHabitat, type HabitatDef } from '../data';
import { atHome, conversionCost, type HabitatObj } from '../game';

/** What turning `h` into `to` takes away: the coins going back would cost, and whether its animals leave their own type. Null when nothing. */
export function conversionLoss(h: HabitatObj, to: HabitatDef): { back: number; home: boolean } | null {
  const back = conversionCost({ ...h, defId: to.id }, getHabitat(h.defId));
  const home = atHome(h);
  return back > 0 || home ? { back, home } : null;
}

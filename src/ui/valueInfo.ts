import {
  ALL_STOCK,
  BASE_RULES,
  BIN_CAPACITY,
  BIN_ID,
  BIN_RADIUS,
  CARE_TYPES,
  HOME_BONUS,
  HOUR_MS,
  MINUTE_MS,
  SPECIES_WITH_MODEL,
  getDecoration,
  getHabitat,
  getPath,
  getShop,
  getStock,
  getStorage,
  liveGenesOf,
  type ParkRules,
  type PathTypeId,
  type SpeciesDef,
  type StockItem,
} from '../data';
import { attractiveness, stockCapacity, trashPenalty, visitorsPerHour, type AttractivenessParts, type GameState } from '../game';
import { defName, formatNumber, t, type HuKey } from '../i18n/t';
import { durationText } from './animalInfo';
import { stockIcon, type IconName } from './icons';

// Every value a decision depends on, as text (spec "Minden érték látható"): the build menu's bubbles, the species
// cards, the habitat panel's header, the park summary under the HUD and the stock panel; the bin's fill is
// binFillLine (src/render/trashLayout.ts), next to the bin's drawing.

/** What the build menu's bubble says about an item: its description, then the numbers that set it apart, by the park's `rules`. */
export function buildInfo(kind: 'habitat' | 'shop' | 'decor' | 'centre' | 'storage' | 'path', id: string, rules: ParkRules = BASE_RULES): string {
  if (kind === 'path') return `${t('build.pathHint')} ${pathEffect(id as PathTypeId)}`;
  const desc = t(`desc.${kind}.${id}` as HuKey);
  switch (kind) {
    case 'habitat':
      return `${desc} ${t('info.attractiveness', { amount: getHabitat(id).attractiveness })} ${homeOf(id)}`;
    case 'decor':
      if (id === BIN_ID) return `${desc} ${t('info.bin', { capacity: BIN_CAPACITY, radius: BIN_RADIUS })}`;
      return `${desc} ${t('info.attractiveness', { amount: getDecoration(id).attractiveness * rules.decorRate })}`;
    case 'shop': {
      const shop = getShop(id);
      return `${desc} ${t('build.earns', { coins: shop.earn, period: durationText(shop.periodMs) })}`;
    }
    case 'storage':
      return `${desc} ${storageRoom(id)}`;
    case 'centre':
      return desc;
  }
}

/** The species at home in habitat type `id`, in the order they unlock. */
export const speciesAtHome = (id: string): SpeciesDef[] => SPECIES_WITH_MODEL.filter((s) => s.habitat === id);

function homeOf(id: string): string {
  const species = speciesAtHome(id).map((s) => defName('speciesMany', s.id));
  return t('info.homeOf', { pct: Math.round(HOME_BONUS * 100), species: species.join(', ') });
}

/** A path type's effect: its neighbour bonus and how much less trash falls on it, or none. */
function pathEffect(id: PathTypeId): string {
  const path = getPath(id);
  const effects: string[] = [];
  if (path.neighbourBonus > 0) effects.push(t('info.pathBonus', { pct: Math.round(path.neighbourBonus * 100) }));
  if (path.trashFactor === 0.5) effects.push(t('info.pathHalfTrash'));
  else if (path.trashFactor < 1) effects.push(t('info.pathLessTrash', { pct: Math.round((1 - path.trashFactor) * 100) }));
  return effects.length > 0 ? t('info.pathEffect', { effects: effects.join(', ') }) : t('info.pathNoEffect');
}

/** The room a storage building adds: "+150 minden ételből." when it adds the same to every feed, else item by item. */
function storageRoom(id: string): string {
  const room = Object.entries(getStorage(id).capacity) as [StockItem, number][];
  const feeds = ALL_STOCK.filter((s) => s.id !== 'water');
  const first = room[0];
  if (first && room.length === feeds.length && room.every(([item, amount]) => item !== 'water' && amount === first[1])) {
    return t('info.storageAllFeed', { amount: first[1] });
  }
  return room.map(([item, amount]) => t('info.storageItem', { amount, item: defName('stock', item).toLowerCase() })).join(' ');
}

/** The three figures of a species card: the attractiveness an animal brings, how long its feed and water last, and what each care takes. */
export function animalFigures(species: SpeciesDef): { icon: IconName; value: string; label: string; hint: string }[] {
  const care = (item: StockItem, units: number, drainMs: number) => ({
    icon: stockIcon(item),
    value: spanText(drainMs),
    label: t('info.figure.units', { units, item: defName('stock', item).toLowerCase() }),
    hint: t('info.figure.careHint'),
  });
  return [
    { icon: 'heart', value: `+${formatNumber(species.attractiveness)}`, label: t('info.figure.attractiveness'), hint: t('info.figure.attractivenessHint') },
    care(species.feed, species.feedUnits, species.drainMs.feed),
    care('water', species.waterUnits, species.drainMs.water),
  ];
}

/**
 * The details of a species card: how many fit in a habitat, the XP each care pays an animal, then how much more a cub brings and, for a species with a colour variant
 * in play (liveGenesOf), a variant, and the equipment it likes best.
 */
export function animalDetails(species: SpeciesDef, rules: ParkRules = BASE_RULES): string {
  const xp = t('info.careXp', {
    cares: CARE_TYPES.map((c) => t('info.careXpItem', { care: t(`care.${c}`).toLowerCase(), xp: species.xp[c] })).join(', '),
  });
  const more = [t('info.cub', { rate: rules.cubRate })];
  if (liveGenesOf(species.id).length > 0) more.push(t('info.variant', { rate: rules.variantRate }));
  return `${t('info.headcount', { count: species.maxAdults })}. ${xp}. ${more.join(', ')}. ${t('info.favourite', { equipment: defName('equipment', species.favourite).toLowerCase() })}.`;
}

/** A time span in whole hours when it is a whole number of them, else in minutes. */
function spanText(ms: number): string {
  return ms % HOUR_MS === 0 ? t('info.figure.hours', { hours: ms / HOUR_MS }) : t('info.figure.minutes', { minutes: Math.round(ms / MINUTE_MS) });
}

/**
 * A habitat's attractiveness and its parts (attractivenessOf), with its place among the habitats of its species and,
 * while the care bonus runs, its factor and the time `bonusLeftMs` it has left.
 */
export function habitatAttractivenessLine(parts: AttractivenessParts, bonusLeftMs = 0): string {
  const line = t('info.habitatAttractiveness', {
    total: Math.round(parts.total),
    own: parts.own,
    animals: Math.round(parts.animals),
    pct: Math.round(parts.bonusPct * 100),
  });
  // The repeat factor, the care bonus, the equipment, the home bonus and the landscape go inside the parenthesis: "…, 3. kifutó ebből a fajból: ×0,64)".
  const extras: string[] = [];
  if (parts.rank !== 1) extras.push(t('info.repeat', { rank: parts.rank, factor: Math.round(parts.repeat * 100) / 100 }));
  if (parts.careBonus !== 1) extras.push(t('info.careBonus', { factor: parts.careBonus, left: durationText(bonusLeftMs) }));
  if (parts.equipment !== 1) extras.push(t('info.equipment', { factor: parts.equipment }));
  if (parts.home !== 1) extras.push(t('info.home', { factor: parts.home }));
  if (parts.landscape !== 1) extras.push(t('info.landscape', { factor: parts.landscape }));
  return extras.length === 0 ? line : `${line.slice(0, -1)}, ${extras.join(', ')})`;
}

/** The zoo's attractiveness, its visitors an hour and the share the trash keeps away. */
export function parkSummary(state: GameState, at: number): string {
  return t('info.park', {
    attractiveness: Math.round(attractiveness(state, at)),
    visitors: Math.round(visitorsPerHour(state, at)),
    pct: Math.round(trashPenalty(state) * 100),
  });
}

/** An item's stock against its room, and where the room comes from. */
export function stockCapacityLine(state: GameState, item: StockItem): string {
  const capacity = stockCapacity(state, item);
  const base = getStock(item).baseCapacity;
  return t('info.stockCapacity', { amount: state.stock[item], capacity, base, extra: capacity - base });
}

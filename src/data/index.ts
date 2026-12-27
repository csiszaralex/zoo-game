import { ALL_DECORATIONS, BIN_ID, DECOR_THEMES } from './decorations';
import { ALL_HABITATS } from './habitats';
import { ALL_SHOPS } from './shops';
import { ALL_SPECIES } from './species';
export { CARE_XP_DRAIN_REF_MIN } from './species';
import { ALL_STOCK } from './stock';
import { BREEDING_CENTRE } from './centre';
import { ALL_STORAGE } from './storage';
import { ALL_PATHS } from './paths';
import type { CentreDef, DecorationDef, HabitatDef, PathDef, ShopDef, SpeciesDef, StockDef, StockItem, StorageDef } from './types';

export * from './areas';
export * from './balance';
export * from './equipment';
export * from './firstSteps';
export * from './goals';
export * from './premium';
export * from './safari';
export * from './traits';
export { HOLIDAY_IDS, holidayAt, nextHoliday, type HolidayId } from './holidays';
export { PENDING_MODELS, SPECIES_WITH_MODEL, hasModel } from './models';
export { ALL_GENES, getGene, liveGenesOf } from './genes';
export { MAX_NAME_LENGTH, NAMES, namesFor } from './names';
export { BREEDING_CENTRE, CENTRE_SLOTS, CENTRE_SLOT_KINDS, nextCentreSlot } from './centre';
export { LAST_CONTENT_LEVEL, unlocksAt, type Unlock } from './unlocks';
export { expectedXpPerActiveMinute } from './xpIncome';
export { shopEarnPerTileHour } from './shops';
export { STOCK_PACKS, stockDiscountPercent } from './stock';
export * from './types';
export { BIN_ID, DECOR_THEMES };
export { ALL_DECORATIONS, ALL_HABITATS, ALL_SHOPS, ALL_SPECIES, ALL_PATHS, ALL_STOCK, ALL_STORAGE };

function lookup<T extends { id: string }>(list: readonly T[], kind: string): (id: string) => T {
  const byId = new Map(list.map((d) => [d.id, d]));
  return (id) => {
    const def = byId.get(id);
    if (!def) throw new Error(`Unknown ${kind} id: ${id}`);
    return def;
  };
}

const species = lookup<SpeciesDef>(ALL_SPECIES, 'species');
const habitat = lookup<HabitatDef>(ALL_HABITATS, 'habitat');
const shop = lookup<ShopDef>(ALL_SHOPS, 'shop');
const decoration = lookup<DecorationDef>(ALL_DECORATIONS, 'decoration');
const stock = lookup<StockDef>(ALL_STOCK, 'stock');

export const getSpecies = (id: string): SpeciesDef => species(id);
export const getHabitat = (id: string): HabitatDef => habitat(id);
export const getShop = (id: string): ShopDef => shop(id);
export const getDecoration = (id: string): DecorationDef => decoration(id);
export const getStock = (id: StockItem): StockDef => stock(id);
export const getCentre = lookup<CentreDef>([BREEDING_CENTRE], 'centre');
export const getStorage = lookup<StorageDef>(ALL_STORAGE, 'storage');
export const getPath = lookup<PathDef>(ALL_PATHS, 'path');

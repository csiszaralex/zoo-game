import type { Rarity } from './balance';
import type { HolidayId } from './holidays';

export type FeedType = 'grass' | 'meat' | 'grain' | 'fish' | 'fruit';
export type StockItem = FeedType | 'water';
export const CARE_TYPES = ['feed', 'water', 'groom', 'cuddle'] as const;
export type CareType = (typeof CARE_TYPES)[number];
export type Sex = 'm' | 'f';
/** A piece of equipment a habitat can get (src/data/equipment.ts): a pool, a climbing frame or a shelter. */
export type EquipmentKind = 'pool' | 'climber' | 'shelter';

/** Body size of a species; with SpeciesInput.group it sets the head count (HEADCOUNT) and the portions (PORTIONS). */
export type SpeciesSize = 'small' | 'medium' | 'large';

/**
 * A species as the table writes it: only what is the species' own. Its price, attractiveness, head count, care XP and
 * portions are worked out from its unlock level and size (deriveSpecies, src/data/species.ts).
 */
export type SpeciesInput = Omit<SpeciesDef, 'cost' | 'resale' | 'attractiveness' | 'maxAdults' | 'xp' | 'feedUnits' | 'waterUnits' | 'valueFactor'> & {
  /** A rare tweak of the species' whole value (1 when absent). */
  valueFactor?: number;
  /** Overrides the size's feed portion, where the species eats differently (the big cats: rarely, but a lot). */
  feedUnits?: number;
};

export interface SpeciesDef {
  id: string;
  size: SpeciesSize;
  /** Lives in a group (a herd, a pack, a mob): a little more of it fits a habitat (HEADCOUNT). */
  group: boolean;
  /** Multiplier of the species' whole value against its level's curves; 1 for nearly every species. */
  valueFactor: number;
  /** How hard it breeds in real zoos, independent of the unlock level; drives the BREEDING per-rarity tables. */
  rarity: Rarity;
  unlockLevel: number;
  cost: number;
  resale: number;
  attractiveness: number;
  maxAdults: number;
  feed: FeedType;
  /** The equipment it likes best: that one brings more in its habitat (equipmentBonus). */
  favourite: EquipmentKind;
  /** HabitatDef id where it is at home (HOME_BONUS); any species may live in any habitat. */
  habitat: string;
  /** Units of stock per animal for a feeding from an empty meter; a partial one uses its share (careStockNeed). */
  feedUnits: number;
  /** Units of water per animal for a watering from an empty meter, like feedUnits. */
  waterUnits: number;
  /** Time from full to empty, per care meter. */
  drainMs: Record<CareType, number>;
  /** XP per animal when the meter is completely empty. */
  xp: Record<CareType, number>;
  /** Key into MODELS (src/render/models.ts) or PENDING_MODELS (src/data/models.ts) while the model is missing; equals the species id. */
  model: string;
}

export interface HabitatDef {
  id: string;
  unlockLevel: number;
  cost: number;
  resale: number;
  attractiveness: number;
  size: 2;
  groundColor: string;
}

export interface ShopDef {
  id: string;
  unlockLevel: number;
  cost: number;
  resale: number;
  earn: number;
  periodMs: number;
  size: 1 | 2;
}

/** What a decoration goes with; `street` is the street furniture, exactly the pathOnly ones. */
export type DecorTheme = 'garden' | 'forest' | 'savanna' | 'camp' | 'winter' | 'sights' | 'holiday' | 'street';

export interface DecorationDef {
  id: string;
  theme: DecorTheme;
  /** The holiday it can be bought in, for exactly those of the `holiday` theme. */
  holiday?: HolidayId;
  unlockLevel: number;
  cost: number;
  resale: number;
  attractiveness: number;
  size: 1 | 2 | 3;
  pathOnly: boolean;
}

/** A colour variant gene of a species (spec "Gének és színváltozatok"); an animal carries 0, 1 or 2 copies. */
export interface GeneDef {
  id: string;
  speciesId: string;
  /** A dominant variant shows with one copy (no hidden carriers); a recessive one only with two. */
  dominant: boolean;
  /** Chance that a bought animal carries one copy. */
  carrierChance: number;
  /** When an animal shows several variants of its species, the lowest priority's texture is drawn. */
  priority: number;
  /** A gene is in play only once its variant texture exists (liveGenesOf). */
  textureReady: boolean;
}

export interface CentreDef {
  id: string;
  unlockLevel: number;
  cost: number;
  resale: number;
  size: 2;
}

/** A place of the breeding centre: the nursery grows a cub up faster, the gene test shows an animal's genes. */
export type CentreSlotKind = 'nursery' | 'geneTest';

/** A storage building (spec "Különleges épületek"): each one built adds `capacity` to the stock limits. */
export interface StorageDef {
  id: string;
  unlockLevel: number;
  cost: number;
  resale: number;
  size: 2;
  capacity: Partial<Record<StockItem, number>>;
}

export interface StockDef {
  id: StockItem;
  price: number;
  baseCapacity: number;
}

export const PATH_TYPES = ['dirt', 'gravel', 'stone', 'fancy'] as const;
export type PathTypeId = (typeof PATH_TYPES)[number];

/** A path type (spec "Úttípusok"): its price per tile and its effects. */
export interface PathDef {
  id: PathTypeId;
  unlockLevel: number;
  cost: number;
  resale: number;
  /** Attractiveness bonus per side-adjacent tile of this type, for the decorations and habitats beside it (0.03 = +3%). */
  neighbourBonus: number;
  /** Multiplier of the trash dropped on a tile of this type (0.5 = half). */
  trashFactor: number;
}

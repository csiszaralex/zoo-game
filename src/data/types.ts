export type FeedType = 'grass' | 'meat' | 'grain' | 'fish' | 'fruit';
export type StockItem = FeedType | 'water';
export const CARE_TYPES = ['feed', 'water', 'groom', 'cuddle'] as const;
export type CareType = (typeof CARE_TYPES)[number];
export type Sex = 'm' | 'f';

export interface SpeciesDef {
  id: string;
  unlockLevel: number;
  cost: number;
  resale: number;
  attractiveness: number;
  maxAdults: number;
  feed: FeedType;
  /** Suggested HabitatDef id; any species may live in any habitat. */
  habitat: string;
  /** Units of stock used per animal per feeding. */
  feedUnits: number;
  /** Units of water used per animal per watering. */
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
  size: 1;
}

export interface DecorationDef {
  id: string;
  unlockLevel: number;
  cost: number;
  resale: number;
  attractiveness: number;
  size: 1;
  pathOnly: boolean;
}

export interface StockDef {
  id: StockItem;
  price: number;
  baseCapacity: number;
}

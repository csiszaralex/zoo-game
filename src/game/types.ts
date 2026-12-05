import type { CareType, Sex, StockItem } from '../data';

export interface MeterState {
  lastFilledAt: number;
}
export interface Animal {
  id: number;
  speciesId: string;
  sex: Sex;
  /** Shown name; drawn from the species' name list (namesFor) when the animal arrives, the player can rename it. */
  name: string;
  /** When the animal was born; a bought animal counts as born when bought. */
  bornAt: number;
  /** The parents' animal ids; null for a bought animal. */
  motherId: number | null;
  fatherId: number | null;
}
interface Base {
  id: number;
  x: number;
  y: number;
}
export interface HabitatObj extends Base {
  kind: 'habitat';
  defId: string;
  animals: Animal[];
  meters: Record<CareType, MeterState>;
}
export interface ShopObj extends Base {
  kind: 'shop';
  defId: string;
  lastCollectedAt: number;
}
export interface DecorObj extends Base {
  kind: 'decor';
  defId: string;
}
export interface PathObj extends Base {
  kind: 'path';
}
export type PlacedObject = HabitatObj | ShopObj | DecorObj | PathObj;

export interface GameState {
  version: 1;
  playerId: string;
  createdAt: number;
  seed: number;
  /** The game's random state (mulberry32, src/game/random.ts); starts from `seed`, every draw advances it. */
  rng: number;
  coins: number;
  premium: number;
  /** XP accumulated within the current level (remainder after level-ups), not lifetime XP. */
  xp: number;
  level: number;
  stock: Record<StockItem, number>;
  mainBuilding: { lastCollectedAt: number };
  objects: PlacedObject[];
  nextId: number;
}

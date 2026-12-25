import { BIN_ID, getDecoration, getShop } from '../data';
import {
  NEIGHBOUR_DIRS,
  careBonusActive,
  footprint,
  inCentre,
  isAdult,
  objectSize,
  personalityOf,
  tileKey,
  variantOf,
  type Animal,
  type GameState,
  type HabitatObj,
  type PlacedObject,
} from '../game';
import { defName, t } from '../i18n/t';
import { kindName } from '../ui/variantName';
import type { Rand } from './random';
import { tilesCenter, type TileXY } from './tiles';

// What a visitor looks at, wants and says (render only: a visitor changes nothing in the game).

/** Something beside a path tile worth stopping at: an inhabited habitat, a shop, or a decoration of 2x2 or larger. */
export interface Sight {
  id: number;
  kind: 'habitat' | 'shop' | 'decor';
  /** World position of its centre. */
  x: number;
  z: number;
}

/** What an icon over a visitor's head means: it likes what it sees, or misses a bin, food or a bench here. */
export type Want = 'bin' | 'food' | 'bench';
export type Thought = 'heart' | Want;

/** The chance that a visitor reaching a tile beside a sight stops to look at it. */
const STOP_CHANCE: Readonly<Record<Sight['kind'], number>> = { habitat: 0.5, shop: 0.15, decor: 0.15 };

/** Where a visitor may get something to eat or drink. */
export const FOOD_SHOPS: ReadonlySet<string> = new Set([
  'friesBooth', 'drinkStand', 'restaurant', 'popcornStand', 'cafe', 'iceCreamCart', 'bakery', 'pizzeria', 'cottonCandy', 'hotDogStand',
  'coffeeKiosk', 'iceCreamParlour',
]);
const BENCH_ID = 'bench';
/** A visitor misses food or a bench when there is none within this many tiles (diagonals count as one). */
const FOOD_NEAR = 6;
const BENCH_NEAR = 4;
const TRASH_NEAR = 1;
/** Before this level the player cannot build the thing a visitor would miss. */
const FOOD_LEVEL = Math.min(...[...FOOD_SHOPS].map((id) => getShop(id).unlockLevel));
const BENCH_LEVEL = getDecoration(BENCH_ID).unlockLevel;
const BIN_LEVEL = getDecoration(BIN_ID).unlockLevel;

function sightOf(o: PlacedObject): Sight | null {
  const kind = o.kind === 'habitat' && o.animals.length > 0 ? 'habitat' : o.kind === 'shop' ? 'shop' : o.kind === 'decor' && objectSize(o) > 1 ? 'decor' : null;
  if (!kind) return null;
  const [x, , z] = tilesCenter(footprint(o));
  return { id: o.id, kind, x, z };
}

/** The sights beside each of `tiles`, by tile key; a tile without any is left out. */
export function sightsByTile(objects: readonly PlacedObject[], tiles: readonly TileXY[]): ReadonlyMap<string, readonly Sight[]> {
  const at = new Map<string, Sight>();
  for (const o of objects) {
    const sight = sightOf(o);
    if (sight) for (const f of footprint(o)) at.set(tileKey(f.x, f.y), sight);
  }
  const beside = new Map<string, readonly Sight[]>();
  for (const tile of tiles) {
    const seen = new Set<Sight>();
    for (const [dx, dy] of NEIGHBOUR_DIRS) {
      const sight = at.get(tileKey(tile.x + dx, tile.y + dy));
      if (sight) seen.add(sight);
    }
    if (seen.size > 0) beside.set(tileKey(tile.x, tile.y), [...seen]);
  }
  return beside;
}

/** The sight a visitor stops at, or null to walk on: an animal before anything else, and never the one it just looked at (`seenId`). */
export function chooseSight(sights: readonly Sight[], seenId: number | null, rand: Rand = Math.random): Sight | null {
  const fresh = sights.filter((s) => s.id !== seenId);
  const habitats = fresh.filter((s) => s.kind === 'habitat');
  const from = habitats.length > 0 ? habitats : fresh;
  const sight = from[Math.floor(rand() * from.length)];
  return sight && rand() < STOP_CHANCE[sight.kind] ? sight : null;
}

/** Whether a habitat has something special to see at `at`: a cub, a colour variant or a running care bonus. */
export function isSpecial(h: HabitatObj, at: number): boolean {
  return careBonusActive(h, at) || h.animals.some((a) => !isAdult(a, at) || variantOf(a) !== null);
}

/** What a visitor standing on `tile` misses there, only things the player's level can build. */
export function wantsAt({ objects, level }: Pick<GameState, 'objects' | 'level'>, tile: TileXY): Want[] {
  const near = (o: PlacedObject, reach: number) => footprint(o).some((f) => Math.max(Math.abs(f.x - tile.x), Math.abs(f.y - tile.y)) <= reach);
  const wants: Want[] = [];
  if (level >= BIN_LEVEL && objects.some((o) => o.kind === 'path' && o.trash > 0 && near(o, TRASH_NEAR))) wants.push('bin');
  if (level >= FOOD_LEVEL && !objects.some((o) => o.kind === 'shop' && FOOD_SHOPS.has(o.defId) && near(o, FOOD_NEAR))) wants.push('food');
  if (level >= BENCH_LEVEL && !objects.some((o) => o.kind === 'decor' && o.defId === BENCH_ID && near(o, BENCH_NEAR))) wants.push('bench');
  return wants;
}

/** What a visitor looks at: an object, and in a habitat the animal. */
export interface Watch {
  id: number;
  animalId: number | null;
}

function aboutAnimal(a: Animal, h: HabitatObj, at: number): string[] {
  const { name } = a;
  const species = kindName(a).toLocaleLowerCase('hu');
  const lines = [t(`visitor.personality.${personalityOf(a)}`, { name }), t('visitor.meet', { name, species }), t('visitor.favourite', { name })];
  if (!isAdult(a, at)) lines.push(t('visitor.cub', { name }));
  if (variantOf(a) !== null) lines.push(t('visitor.variant', { species }));
  if (careBonusActive(h, at)) lines.push(t('visitor.careBonus', { name }));
  return lines;
}

function aboutObject(o: PlacedObject): string[] {
  if (o.kind === 'shop') return [t(FOOD_SHOPS.has(o.defId) ? 'visitor.foodShop' : 'visitor.shop', { shop: defName('shop', o.defId) })];
  if (o.kind === 'decor') return [t('visitor.decor', { decor: defName('decor', o.defId) })];
  return [];
}

/** The sentences a visitor may say at `at`: about the icon over its head, else what it looks at, else what it misses here, else the zoo. */
export function visitorLines(state: GameState, at: number, { tile, watch, thought }: { tile: TileXY | null; watch: Watch | null; thought: Thought | null }): string[] {
  if (thought && thought !== 'heart') return [t(`visitor.want.${thought}`)];
  const seen = watch && state.objects.find((o) => o.id === watch.id);
  if (seen?.kind === 'habitat') {
    const animal = seen.animals.find((a) => a.id === watch?.animalId);
    if (animal) return aboutAnimal(animal, seen, at);
  } else if (seen) {
    const lines = aboutObject(seen);
    if (lines.length > 0) return lines;
  }
  const wants = (tile ? wantsAt(state, tile) : []).map((w) => t(`visitor.want.${w}`));
  if (wants.length > 0) return wants;
  const animals = state.objects.flatMap((o) => (o.kind === 'habitat' ? o.animals.filter((a) => inCentre(state, a.id) !== 'nursery') : []));
  return [t('visitor.zoo'), ...animals.map((a) => t('visitor.looking', { name: a.name }))];
}

/** One of `lines`, not the one said last when there is another. */
export function pickLine(lines: readonly string[], last: string | null, rand: Rand = Math.random): string {
  const fresh = lines.filter((l) => l !== last);
  const from = fresh.length > 0 ? fresh : lines;
  const line = from[Math.floor(rand() * from.length)];
  if (line === undefined) throw new Error('pickLine needs at least one line');
  return line;
}

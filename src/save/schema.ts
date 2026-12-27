import { z } from 'zod';
import { ALL_DECORATIONS, AREA_IDS, ALL_GENES, BREEDING_CENTRE, ALL_HABITATS, ALL_SHOPS, ALL_SPECIES, ALL_STOCK, ALL_STORAGE, CARE_TYPES, EQUIPMENT_KINDS, FIRST_STEPS, NOW_GOALS, OPENING_GOALS, PATH_TYPES, SAFARI_REGIONS, SAFARI_SIZE, SAFARI_TRIPS_MAX, TRAIT_CHOICES, TRAIT_IDS, WEEK_GOALS, type StockItem } from '../data';
import { newGoals, type GameState } from '../game';
import { assertType } from '../game/typeAssert';

// Zod mirror of GameState (src/game/types.ts). The compile-time check at the bottom fails if the two drift apart.

const STOCK_IDS = ALL_STOCK.map((s) => s.id) as [StockItem, ...StockItem[]];

/** A string that must be one of the catalog ids; the inferred type stays `string`, as in GameState. */
function catalogId(catalog: readonly { id: string }[], what: string) {
  const ids = new Set(catalog.map((d) => d.id));
  return z.string().refine((id) => ids.has(id), { message: `unknown ${what} id` });
}

const meterSchema = z.strictObject({ lastFilledAt: z.number() });

const animalSchema = z.strictObject({
  id: z.number(),
  speciesId: catalogId(ALL_SPECIES, 'species'),
  sex: z.enum(['m', 'f']),
  name: z.string(),
  bornAt: z.number(),
  motherId: z.number().nullable(),
  fatherId: z.number().nullable(),
  // The breeding fields (births, genes, the centre's gene test) default when missing, so a save from before them
  // (back to the animal identity fields: name, bornAt, parents, rng) loads instead of being unreadable. A
  // bought animal is adult from the start: adultAt 0. An even older save still needs a real migration step.
  adultAt: z.number().default(0),
  genes: z.record(z.string(), z.union([z.literal(0), z.literal(1), z.literal(2)])).default({}),
  restUntil: z.number().default(0),
  geneTested: z.boolean().default(false),
  starred: z.boolean().optional(),
});

const base = { id: z.number(), x: z.number(), y: z.number() };

/** Quarter turns of a shop or a decoration; a save from before turning has none. */
const turn = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]).optional();

const placedObjectSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    ...base,
    kind: z.literal('habitat'),
    defId: catalogId(ALL_HABITATS, 'habitat'),
    // A habitat holds a single species (the first animal decides it, see buyAnimal in src/game/commands.ts).
    animals: z
      .array(animalSchema)
      .refine((animals) => animals.every((a) => a.speciesId === animals[0]?.speciesId), {
        message: 'habitat mixes species',
      }),
    // z.record with an enum key is exhaustive in zod 4: every care type is required, unknown keys are rejected.
    meters: z.record(z.enum(CARE_TYPES), meterSchema),
    birthAt: z.number().nullable().default(null),
    pairing: z
      .strictObject({
        maleId: z.number(),
        femaleId: z.number(),
        endsAt: z.number(),
        steer: z.strictObject({ animalId: z.number(), geneId: catalogId(ALL_GENES, 'gene') }).optional(),
      })
      .nullable().default(null),
    // A save from before the care bonus loads without one.
    careBonusUntil: z.number().default(0),
    equipment: z.strictObject({ kind: z.enum(EQUIPMENT_KINDS), cost: z.number().min(0) }).optional(),
  })
    // A pairing names a male and a female of this habitat (advanceTime reads both when it ends).
    .refine(
      (h) =>
        h.pairing === null ||
        (h.animals.some((a) => a.id === h.pairing!.maleId && a.sex === 'm') &&
          h.animals.some((a) => a.id === h.pairing!.femaleId && a.sex === 'f')),
      { message: 'pairing names animals not in the habitat' },
    ),
  z.strictObject({ ...base, kind: z.literal('shop'), defId: catalogId(ALL_SHOPS, 'shop'), turn, lastCollectedAt: z.number() }),
  z.strictObject({ ...base, kind: z.literal('decor'), defId: catalogId(ALL_DECORATIONS, 'decoration'), turn, fill: z.number().int().min(0).default(0) }),
  z.strictObject({
    ...base,
    kind: z.literal('path'),
    pathType: z.enum(PATH_TYPES).default('dirt'),
    trash: z.number().int().min(0).default(0),
  }),
  z.strictObject({ ...base, kind: z.literal('storage'), defId: catalogId(ALL_STORAGE, 'storage') }),
  z.strictObject({ ...base, kind: z.literal('trophy'), defId: catalogId(ALL_SPECIES, 'species') }),
  z.strictObject({ ...base, kind: z.literal('birthday'), defId: z.string().regex(/^[1-9]\d*$/) }),
  z.strictObject({
    ...base,
    kind: z.literal('centre'),
    defId: catalogId([BREEDING_CENTRE], 'centre'),
    slots: z.array(
      z.strictObject({
        kind: z.enum(['nursery', 'geneTest']),
        job: z.strictObject({ habitatId: z.number(), animalId: z.number(), endsAt: z.number() }).nullable(),
      }),
    ),
  }),
]);

const goalOf = <K extends string>(kinds: readonly [K, ...K[]]) =>
  z.strictObject({ kind: z.enum(kinds), target: z.number().int().positive(), progress: z.number().int().min(0) }).nullable();
const goalsSchema = z.strictObject({
  opening: z.array(z.enum(OPENING_GOALS)),
  now: goalOf(NOW_GOALS),
  nowDay: z.number(),
  nowPaid: z.number(),
  week: goalOf(WEEK_GOALS),
  weekPaid: z.number(),
  own: z.strictObject({ kind: z.enum(['species', 'variant']), id: z.string() })
    // The panel and trackGoals look the id up in its catalog.
    .refine((o) => (o.kind === 'species' ? ALL_SPECIES : ALL_GENES).some((d) => d.id === o.id), { message: 'unknown own goal' })
    .nullable(),
});

const safariTripSchema = z
  .strictObject({
    region: z.enum(SAFARI_REGIONS),
    geneId: catalogId(ALL_GENES, 'gene'),
    cards: z
      .array(z.strictObject({ rough: z.boolean(), hides: z.enum(['nothing', 'tracks', 'coins', 'feed', 'flat', 'animal']), open: z.boolean() }))
      .length(SAFARI_SIZE ** 2),
    at: z.number().int().min(0).max(SAFARI_SIZE ** 2 - 1),
    fuel: z.number().int().min(0),
    refilled: z.boolean(),
    feed: z.enum(STOCK_IDS),
    coins: z.number().min(0),
    feedGot: z.number().min(0),
  })
  // The tracks point to it (trackDirection).
  .refine((s) => s.cards.filter((c) => c.hides === 'animal').length === 1, { message: 'a trip needs one animal' });

export const gameStateSchema = z.strictObject({
  version: z.literal(1),
  playerId: z.string(),
  createdAt: z.number(),
  // A save from before the field does not know it: no card at the first start (awayMs).
  playedAt: z.number().default(0),
  seed: z.number(),
  rng: z.number(),
  coins: z.number(),
  premium: z.number(),
  xp: z.number(),
  level: z.number(),
  stock: z.record(z.enum(STOCK_IDS), z.number()),
  // An older save has no since, settledAt and banked: nothing banked, and the accrual runs from the last collection.
  mainBuilding: z
    .strictObject({ lastCollectedAt: z.number(), since: z.number().optional(), settledAt: z.number().optional(), banked: z.number().min(0).default(0) })
    .transform((m) => ({ lastCollectedAt: m.lastCollectedAt, since: m.since ?? m.lastCollectedAt, settledAt: m.settledAt ?? m.lastCollectedAt, banked: m.banked })),
  // A save from before the areas could be bought has none.
  areas: z.array(z.enum(AREA_IDS)).default([]),
  // Nor does one from before the traits.
  traits: z
    .array(z.enum(TRAIT_IDS))
    .refine((ids) => TRAIT_CHOICES.every((c) => c.traits.filter((id) => ids.includes(id)).length <= 1), { message: 'two traits of one choice' })
    .default([]),
  objects: z.array(placedObjectSchema),
  nextId: z.number(),
  studbook: z.array(animalSchema).default([]),
  trashAt: z.number().nullable().default(null),
  // A save from before the first steps is a running game: it loads without them.
  firstSteps: z.array(z.enum(FIRST_STEPS)).nullable().default(null),
  // Nor does it get the opening goals: it goes on with the ones for now and for the week.
  goals: goalsSchema.default(() => newGoals(false)),
  // A save from before the birthdays has seen none.
  birthdaySeen: z.number().int().min(0).default(0),
  // A save from before the safari starts with every trip that can wait.
  safari: z
    .strictObject({ trips: z.number().int().min(0), day: z.number(), made: z.number().int().min(0), trip: safariTripSchema.nullable() })
    .default(() => ({ trips: SAFARI_TRIPS_MAX, day: 0, made: 0, trip: null })),
});

// Strict type identity (not just mutual assignability, which would let an extra optional field slip through).
type Equals<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
assertType<Equals<z.infer<typeof gameStateSchema>, GameState>>();

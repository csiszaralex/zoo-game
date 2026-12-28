import type { RawSave } from '../migrate';

type Raw = Record<string, unknown>;

/** What street furniture cost when a version 1 save could still have it beside the path. */
const OFF_PATH_COST: Readonly<Record<string, number>> = { bin: 30, bench: 150, lantern: 100 };

/** The fields an animal got while the version stayed 1. */
const animal = (a: Raw): Raw => ({ adultAt: 0, genes: {}, restUntil: 0, geneTested: false, ...a });

function placed(o: Raw): Raw {
  switch (o.kind) {
    case 'habitat':
      return { birthAt: null, pairing: null, careBonusUntil: 0, ...o, animals: (o.animals as Raw[]).map(animal) };
    case 'decor':
      return { fill: 0, ...o };
    case 'path':
      return { pathType: 'dirt', trash: 0, ...o };
    default:
      return o;
  }
}

/**
 * Version 1 to 2. Fields were added for months while the version stayed 1, so a save may lack any of them: here each gets
 * the value of a park from before it. Every value is written out, not taken from the game, which goes on changing.
 */
export function from1(save: RawSave): RawSave {
  const main = save.mainBuilding as Raw;
  const objects = (save.objects as Raw[]).map(placed);
  // Street furniture stands on a path; a piece from before that rule is taken away and paid back.
  const paths = new Set(objects.filter((o) => o.kind === 'path').map((o) => `${String(o.x)},${String(o.y)}`));
  const costOffPath = (o: Raw): number => (o.kind === 'decor' && !paths.has(`${String(o.x)},${String(o.y)}`) ? (OFF_PATH_COST[o.defId as string] ?? 0) : 0);
  const refund = objects.reduce((sum, o) => sum + costOffPath(o), 0);
  return {
    playedAt: 0,
    areas: [],
    traits: [],
    trashAt: null,
    // A running park from before the first steps and the opening goals goes on without them.
    firstSteps: null,
    goals: { opening: [], now: null, nowDay: 0, nowPaid: 0, week: null, weekPaid: 0, own: null },
    birthdaySeen: 0,
    safari: { trips: 3, day: 0, made: 0, trip: null },
    ...save,
    version: 2,
    coins: refund > 0 ? (save.coins as number) + refund : save.coins,
    // Nothing banked, and the accrual runs from the last collection.
    mainBuilding: { since: main.lastCollectedAt, settledAt: main.lastCollectedAt, banked: 0, ...main },
    objects: objects.filter((o) => costOffPath(o) === 0),
    studbook: ((save.studbook ?? []) as Raw[]).map(animal),
  };
}

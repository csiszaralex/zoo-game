import { describe, expect, it } from 'vitest';
import { ALL_SHOPS, ALL_SPECIES, BIN_ID, HOUR_MS, MINUTE_MS, SPECIES_WITH_MODEL, getShop, hasModel, liveGenesOf, targetMinutes } from '../data';
import { advanceTime, groundTrash, shopTileLimit, shopTilesUsed, type GameState } from '../game';
import { MEASURED_XP_PER_ACTIVE_MINUTE } from '../data/xpTable';
import { referenceXpTable, XP_TABLE_TOLERANCE } from './calibrate';
import { tableDrift } from './fixedPoint';
import { REFERENCE_PLAYER, SIM_EPOCH, shopShare, simulateDetailed, unlockToFieldDays, type LevelRecord, type SimResult } from './referencePlayer';

const DAY_H = 24;
/**
 * Most days between reaching a species' unlock level and fielding it (#37: the mixed player saves up for the next species
 * and spends on nothing else meanwhile). Measured worst on the calibration seeds 1 to 3: 4.003, 3.500 and 3.504 days,
 * all the donkey, which unlocks at level 2 and waits behind the better species savingFor picks first; the shop tile limit
 * (shopTileLimit: two tiles up to level 5) stretched it from 4.2 days. Alex set 5.5 days (#39); it was 5.5038 on seed 1
 * before the goals (trackGoals) paid coins. Early on ten species unlock in three days
 * and the weak ones wait for the better ones; at the end three species of ~250k coins each unlock in three days.
 */
const MAX_UNLOCK_TO_FIELD_DAYS = 5.5;
/** One session of the reference player: its active minutes come in whole sessions. */
const SESSION_MINUTES = Math.max(...REFERENCE_PLAYER.sessions.map((x) => x.minutes));
const result = simulateDetailed(REFERENCE_PLAYER);

describe('reference player breeding centre', () => {
  // Measured once when the file loads, like `result` (a 30-day run takes longer than a test's default timeout).
  const centre = simulateDetailed({ ...REFERENCE_PLAYER, days: 30 }).final.objects.find((o) => o.kind === 'centre');

  it('buys its nursery places on schedule: four of them by day 30, whatever the gene test place costs', () => {
    expect(centre?.kind === 'centre' && centre.slots.filter((x) => x.kind === 'nursery').length).toBeGreaterThanOrEqual(4);
  });
});
// Three reference runs (CALIBRATION_SEEDS), measured once when the file loads, like `result`.
const referenceTable = referenceXpTable();

/**
 * The per-level bounds of the spec, checked for one run of the reference player; a late level may miss its target
 * minutes by `lateTolerance`.
 */
function levelBounds(run: SimResult, lateTolerance = SESSION_MINUTES): void {
  const records: LevelRecord[] = run.levels;
  const endAt = SIM_EPOCH + REFERENCE_PLAYER.days * DAY_H * HOUR_MS;

  it('every level takes at most 2 calendar days', () => {
    for (const r of records) expect(r.calendarHours, `level ${r.level}`).toBeLessThanOrEqual(2 * DAY_H);
    // The level still open when the simulation ends must not have stalled either.
    const last = records.at(-1);
    const openSince = last ? last.reachedAt + last.calendarHours * HOUR_MS : SIM_EPOCH;
    expect((endAt - openSince) / HOUR_MS).toBeLessThanOrEqual(2 * DAY_H);
  });

  it('levels 1-9 take at most 15 active minutes each', () => {
    for (const r of records.filter((x) => x.level <= 9)) {
      expect(r.activeMinutes, `level ${r.level}`).toBeLessThanOrEqual(15);
    }
  });

  // Each late level against its own target (targetMinutes: 30, growing from level 15 to 45 at level 30), within one
  // session (12 minutes): the reference player's minutes come in whole sessions (Alex, plan breeding-4 Task 4).
  it(`levels 10+ take their target active minutes, within ${lateTolerance} minutes`, () => {
    const late = records.filter((x) => x.level >= 10);
    expect(late.length).toBeGreaterThan(0);
    for (const r of late) {
      expect(Math.abs(r.activeMinutes - targetMinutes(r.level)), `level ${r.level}: ${r.activeMinutes} min`).toBeLessThanOrEqual(lateTolerance);
    }
  });

  it('reaches at least level 15 in 60 days', () => {
    expect(REFERENCE_PLAYER.days).toBe(60);
    const reached = (records.at(-1)?.level ?? 0) + 1;
    expect(reached).toBeGreaterThanOrEqual(15);
  });
}

describe('reference player balance (spec: Előrehaladás)', () => {
  levelBounds(result);
});

// The run above and the xp table (pnpm simulate --calibrate) use the full design content (ALL_SPECIES). The player
// can buy only the species that have a model, so the same per-level bounds must hold for that run too (xp table
// freshness is not checked here: the table belongs to the full content).
describe('reference player balance with only the species that have a model (same per-level bounds)', () => {
  const playable = simulateDetailed({ ...REFERENCE_PLAYER, species: SPECIES_WITH_MODEL });

  levelBounds(playable);

  it('buys only species that have a model', () => {
    expect(playable.milestones.firstFielded.size).toBeGreaterThan(0);
    for (const id of playable.milestones.firstFielded.keys()) expect(hasModel(id), id).toBe(true);
    const animals = playable.final.objects.flatMap((o) => (o.kind === 'habitat' ? o.animals : []));
    expect(animals.length).toBeGreaterThan(0);
    for (const a of animals) expect(hasModel(a.speciesId), a.speciesId).toBe(true);
  });
});

// Economy target (controller's ruling, the spec gives no numbers): coins stay a real constraint
// while there is phase-1 content to buy. Coins piling up after the last upgrade is accepted for
// phase 1; phase 4 adds expansions as the sink.
describe('a first hour played in one go (B3)', () => {
  const hour = simulateDetailed({ ...REFERENCE_PLAYER, days: 1, sessions: [{ startHour: 8, minutes: 60 }] });

  it('reaches level 5 within half an hour', () => {
    // Measured 25.5 minutes on seeds 1 to 3.
    // `levels` lists the finished levels only, so the end of level 4 is read.
    const level4 = hour.levels.find((l) => l.level === 4);
    const reached = level4 ? level4.reachedAt + level4.calendarHours * HOUR_MS : Infinity;
    expect((reached - (SIM_EPOCH + 8 * HOUR_MS)) / MINUTE_MS).toBeLessThanOrEqual(30);
  });

  it('gets paid for goals on the way', () => expect(hour.goalRewards.coins).toBeGreaterThanOrEqual(200));
});

describe('goals', () => {
  // Measured 3.3 percent on seeds 1 to 3 over 60 days.
  it('pay a small part of what the zoo collects', () => {
    const { shops, main } = result.collected;
    expect(result.goalRewards.coins / (shops + main)).toBeLessThanOrEqual(0.05);
  });
});

describe('reference player economy', () => {
  const { milestones } = result;

  it('the layout is not full before level 8', () => {
    expect(milestones.layoutFullLevel).toBeDefined();
    expect(milestones.layoutFullLevel as number).toBeGreaterThanOrEqual(8);
  });

  it('the player fields wolves by day 21', () => {
    const wolfAt = milestones.firstFielded.get('wolf');
    expect(wolfAt).toBeDefined();
    expect(((wolfAt as number) - SIM_EPOCH) / (DAY_H * HOUR_MS)).toBeLessThanOrEqual(21);
  });

  it('coins at the moment the last upgrade is done are below 50_000', () => {
    expect(milestones.lastUpgrade).toBeDefined();
    expect(milestones.lastUpgrade?.coins as number).toBeLessThan(50_000);
  });

  it(`fields every species within ${MAX_UNLOCK_TO_FIELD_DAYS} days of unlocking it`, () => {
    for (const s of ALL_SPECIES) {
      const days = unlockToFieldDays(result, s);
      expect(days, s.id).toBeDefined();
      expect(days as number, s.id).toBeLessThanOrEqual(MAX_UNLOCK_TO_FIELD_DAYS);
    }
  });

  it('shops bring 20 to 35 percent of the collected coins', () => {
    const { shops, main } = result.collected;
    const share = shopShare(result);
    expect(share, `shops ${shops}, main building ${main}`).toBeGreaterThanOrEqual(0.2);
    expect(share, `shops ${shops}, main building ${main}`).toBeLessThanOrEqual(0.35);
  });

  it('swaps its old shops for newer ones', () => {
    const shops = result.final.objects.filter((o) => o.kind === 'shop');
    const best = ALL_SHOPS.filter((s) => s.size === 1 && s.unlockLevel <= result.final.level).sort((a, b) => b.unlockLevel - a.unlockLevel)[0]!;
    expect(shops.some((o) => o.defId === best.id)).toBe(true);
    expect(shops.every((o) => getShop(o.defId).unlockLevel > 16)).toBe(true);
  });

  it('builds no more shop tiles than its level allows', () => {
    for (const run of [simulateDetailed({ ...REFERENCE_PLAYER, days: 2 }), result]) {
      expect(shopTilesUsed(run.final), `level ${run.final.level}`).toBeLessThanOrEqual(shopTileLimit(run.final.level));
    }
  });

  it('keeps no one-tile shop more than one one-tile type behind the best unlocked one', () => {
    const tiers = ALL_SHOPS.filter((s) => s.size === 1).sort((a, b) => a.unlockLevel - b.unlockLevel);
    const bestTier = tiers.filter((s) => s.unlockLevel <= result.final.level).length - 1;
    for (const o of result.final.objects) {
      if (o.kind !== 'shop' || getShop(o.defId).size !== 1) continue;
      expect(tiers.findIndex((s) => s.id === o.defId), o.defId).toBeGreaterThanOrEqual(bestTier - 1);
    }
  });
});

describe('breeding (spec: a szimulált játékos is tenyészt)', () => {
  it('the reference player uses the breeding tools', () => {
    const b = result.milestones.breeding;
    expect(b.births).toBeGreaterThan(0);
    expect(b.pairings).toBeGreaterThan(0);
    expect(b.nursery).toBeGreaterThan(0);
    // A full habitat makes room for the next cub by selling an adult (plan breeding-4 Task 3).
    expect(b.sold).toBeGreaterThan(0);
    // A gene test only tells something about a species with a colour variant in play (the tiger today).
    const geneSpecies = [...result.milestones.firstFielded.keys()].some((id) => liveGenesOf(id).length > 0);
    expect(b.geneTests > 0 || !geneSpecies, 'a species with a colour variant was kept, but no gene test ran').toBe(true);
  });

  it('a closed day catches up births and trash', () => {
    const short = simulateDetailed({ ...REFERENCE_PLAYER, days: 6, sessions: [{ startHour: 8, minutes: 12 }] });
    expect(short.milestones.breeding.births).toBeGreaterThan(0);
    expect(short.milestones.trashFromClosedHours).toBeGreaterThan(0);
  });
});

describe('care bonus (spec 2026-12-11-care "Bónusz")', () => {
  it('the reference player earns the care bonus', () => expect(result.milestones.careBonuses).toBeGreaterThan(0));
});

describe('one species (spec breeding-4: a park of one species must not pay off)', () => {
  // A player that stacks the best species against the mixed reference: it may reach level 30 at most 10% sooner.
  const single = simulateDetailed({ ...REFERENCE_PLAYER, strategy: 'single' });
  const dayOf30 = (run: SimResult) => ((run.levels.find((l) => l.level === 30)?.reachedAt ?? Infinity) - SIM_EPOCH) / (DAY_H * HOUR_MS);

  it('a park of one species is not much faster than a mixed one', () => {
    expect(dayOf30(result), 'the mixed player reaches level 30').toBeLessThan(Infinity);
    expect(dayOf30(single), `single ${dayOf30(single).toFixed(1)} days, mixed ${dayOf30(result).toFixed(1)}`).toBeGreaterThanOrEqual(0.9 * dayOf30(result));
  });
});

/**
 * Pieces on the ground `hours` after the end of the last session of day `days` of the reference player's `park`, every
 * path tile and bin cleaned at that moment (#38: the trash piles up logarithmically). `withoutBins` sells the bins
 * first, for the pace a player sees on the paths themselves.
 */
function trashAfter(park: GameState, days: number, hours: number, withoutBins = false): number {
  const last = REFERENCE_PLAYER.sessions.at(-1)!;
  const from = SIM_EPOCH + ((days - 1) * DAY_H + last.startHour) * HOUR_MS + last.minutes * MINUTE_MS;
  const clean: GameState = {
    ...park,
    trashAt: null,
    objects: park.objects
      .filter((o) => !withoutBins || o.kind !== 'decor' || o.defId !== BIN_ID)
      .map((o) => (o.kind === 'path' ? { ...o, trash: 0 } : o.kind === 'decor' ? { ...o, fill: 0 } : o)),
  };
  return groundTrash(advanceTime(advanceTime(clean, from).state, from + hours * HOUR_MS).state);
}

describe('trash curve (#38)', () => {
  // Measured 7, 7 and 9 on seeds 1 to 3 after the shop limit (#39); the bound was 8 when #38 measured exactly 8.
  it('the late park gathers about 10 pieces in 12 hours away', () => {
    const night = trashAfter(result.final, REFERENCE_PLAYER.days, 12);
    expect(night).toBeGreaterThanOrEqual(7);
    expect(night).toBeLessThanOrEqual(12);
  });

  // Without its bins: with them, they catch every piece of a session and none reaches the ground.
  it('a session in the late park without bins drops 1 to 3 pieces', () => {
    const session = trashAfter(result.final, REFERENCE_PLAYER.days, SESSION_MINUTES / 60, true);
    expect(session).toBeGreaterThanOrEqual(1);
    expect(session).toBeLessThanOrEqual(3);
  });

  it('an early park gathers less, and a day and a half away stays well under the cap', () => {
    const early = simulateDetailed({ ...REFERENCE_PLAYER, days: 3 }).final;
    expect(trashAfter(early, 3, 12)).toBeLessThan(trashAfter(result.final, REFERENCE_PLAYER.days, 12));
    expect(trashAfter(result.final, REFERENCE_PLAYER.days, 36)).toBeLessThanOrEqual(15);
  });
});

describe('xp table', () => {
  it('the committed xp table is fresh', () => {
    // Fails when data changed without `pnpm simulate --calibrate`. Both tables are flat after their last entry; the
    // measurement is the calibration's own, over CALIBRATION_SEEDS.
    const { share, level } = tableDrift(referenceTable, MEASURED_XP_PER_ACTIVE_MINUTE);
    expect(share, `level ${level}`).toBeLessThanOrEqual(XP_TABLE_TOLERANCE);
  });
});

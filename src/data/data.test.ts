import { describe, expect, it } from 'vitest';
import {
  ALL_DECORATIONS,
  ALL_HABITATS,
  ALL_SHOPS,
  ALL_SPECIES,
  ALL_STOCK,
  BREEDING,
  CARE_TYPES,
  getDecoration,
  getHabitat,
  getShop,
  getSpecies,
  getStock,
  habitatAttractivenessAt,
  habitatCostAt,
  habitatXpPerMinuteAt,
  CARE_XP_DRAIN_REF_MIN,
  CARE_XP_SHARE,
  HOUR_MS,
  SHOP_ACCRUAL_CAP_MS,
  SHOP_BIG_BONUS,
  SHOP_PAYBACK_HOURS,
  shopEarnPerTileHour,
  type ShopDef,
} from './index';
import { deriveSpecies } from './species';

const MIN = 60_000;
const FEED_TYPES = ['grass', 'meat', 'grain', 'fish', 'fruit'];

function unique(ids: readonly string[]): boolean {
  return new Set(ids).size === ids.length;
}

describe('definition data', () => {
  it('no kind of habitat waits longer than 18 levels for its next species', () => {
    for (const h of ALL_HABITATS) {
      const levels = ALL_SPECIES.filter((s) => s.habitat === h.id).map((s) => s.unlockLevel);
      for (const [i, level] of levels.slice(1).entries()) expect(level - levels[i]!, `${h.id}, level ${level}`).toBeLessThanOrEqual(18);
    }
  });

  it('has 40 species: the 39 quadrupeds of docs/art/animal-models.md section A and the flamingo', () => {
    expect(ALL_SPECIES).toHaveLength(40);
  });

  it('has the 8 habitat types', () => {
    expect(ALL_HABITATS.map((h) => h.id).sort()).toEqual(
      ['arctic', 'desert', 'forest', 'jungle', 'meadow', 'rocky', 'savanna', 'swamp']);
  });

  it('every species suggests an existing habitat that unlocks no later than the species', () => {
    for (const s of ALL_SPECIES) expect(getHabitat(s.habitat).unlockLevel, s.id).toBeLessThanOrEqual(s.unlockLevel);
  });

  it('all ids are unique within each category', () => {
    expect(unique(ALL_SPECIES.map((d) => d.id))).toBe(true);
    expect(unique(ALL_HABITATS.map((d) => d.id))).toBe(true);
    expect(unique(ALL_SHOPS.map((d) => d.id))).toBe(true);
    expect(unique(ALL_DECORATIONS.map((d) => d.id))).toBe(true);
    expect(unique(ALL_STOCK.map((d) => d.id))).toBe(true);
  });

  // The model key is checked against MODELS in src/render/models.test.ts (with PENDING_MODELS from src/data/models.ts),
  // so data stays free of render imports.
  it('every species references an existing feed type', () => {
    for (const s of ALL_SPECIES) {
      expect(FEED_TYPES).toContain(s.feed);
      expect(s.maxAdults).toBeGreaterThanOrEqual(3);
      expect(s.maxAdults).toBeLessThanOrEqual(10);
      expect(ALL_STOCK.map((x) => x.id)).toContain(s.feed);
    }
  });

  // Water may outlast food (a camel drinks rarely), and a quick drinker (zebra) may run dry before its cuddle meter
  // does, so only cuddle before feed and feed before groom are kept.
  it('drain order: cuddle before feed, feed before groom', () => {
    for (const s of ALL_SPECIES) {
      const d = s.drainMs;
      expect(d.cuddle).toBeLessThan(d.feed);
      expect(d.feed).toBeLessThan(d.groom);
    }
  });

  it('every species cuddles out in 50 to 80 minutes', () => {
    expect(ALL_SPECIES.every((s) => s.drainMs.cuddle >= 50 * MIN && s.drainMs.cuddle <= 80 * MIN)).toBe(true);
  });

  // The price and the portions are worked out now (deriveSpecies); the drains stay the original ones, except cuddle,
  // which is ten times slower (spec 2026-12-11-care "Kedv").
  it('zebra keeps the original drain times, with the ten times slower cuddle', () => {
    const z = getSpecies('zebra');
    expect(z.unlockLevel).toBe(1);
    expect(z.drainMs.feed).toBe(90 * MIN);
    expect(z.drainMs.water).toBe(45 * MIN);
    expect(z.drainMs.groom).toBe(120 * MIN);
    expect(z.drainMs.cuddle).toBe(50 * MIN);
  });

  it('has at least one unlockable item at level 1 in each category', () => {
    for (const list of [ALL_SPECIES, ALL_HABITATS, ALL_DECORATIONS]) {
      expect(list.some((d) => d.unlockLevel === 1)).toBe(true);
    }
    expect(ALL_STOCK.length).toBeGreaterThan(0);
  });

  it('lookups return the definition and throw on unknown ids', () => {
    expect(getSpecies('wolf').feed).toBe('meat');
    expect(getHabitat('meadow').size).toBe(2);
    expect(getShop('toyBooth').earn).toBe(Math.round(shopEarnPerTileHour(4) * 0.75));
    expect(getDecoration('bench').pathOnly).toBe(true);
    expect(getStock('water').price).toBe(1);
    expect(() => getSpecies('dragon')).toThrow();
    expect(() => getHabitat('dragon')).toThrow();
    expect(() => getShop('dragon')).toThrow();
    expect(() => getDecoration('dragon')).toThrow();
    expect(() => getStock('dragon' as never)).toThrow();
  });

  it('resale is 20% of cost and care xp covers every care type', () => {
    for (const d of [...ALL_SPECIES, ...ALL_HABITATS, ...ALL_SHOPS, ...ALL_DECORATIONS]) {
      expect(d.resale).toBe(Math.floor(d.cost * 0.2));
    }
    for (const s of ALL_SPECIES) {
      for (const c of CARE_TYPES) expect(s.xp[c]).toBeGreaterThan(0);
    }
  });
});

describe('decorations', () => {
  it('no decoration but the bin is a better deal than the first ones: at least 20 coins per point of attractiveness', () => {
    for (const d of ALL_DECORATIONS.filter((d) => d.attractiveness > 0)) expect(d.cost / d.attractiveness, d.id).toBeGreaterThanOrEqual(20);
  });

  it('none gives more per tile than the fountain', () => {
    const { attractiveness } = getDecoration('fountain');
    for (const d of ALL_DECORATIONS) expect(d.attractiveness / d.size ** 2, d.id).toBeLessThanOrEqual(attractiveness);
  });

  it('the street furniture is exactly what stands on a path', () => {
    for (const d of ALL_DECORATIONS) {
      expect(d.theme === 'street', d.id).toBe(d.pathOnly);
      expect(d.theme === 'holiday', d.id).toBe(d.holiday !== undefined);
    }
  });
});

describe('big shops and decorations', () => {
  it('big shops and decorations have their sizes', () => {
    const size = (id: string) => (ALL_SHOPS.find((d) => d.id === id) ?? ALL_DECORATIONS.find((d) => d.id === id))?.size;
    expect([size('restaurant'), size('giftShop'), size('statue'), size('treeGroup'), size('pond')]).toEqual([2, 2, 2, 2, 3]);
  });
});

describe('breeding numbers', () => {
  it('every rarity from 1 to 4 is used, and it is not tied to the unlock level', () => {
    expect(new Set(ALL_SPECIES.map((s) => s.rarity))).toEqual(new Set([1, 2, 3, 4]));
    expect(getSpecies('cheetah').rarity).toBe(4);
    expect(getSpecies('lion').rarity).toBe(2);
  });

  it('every per-rarity table has four entries and the rarest species never breed on their own', () => {
    for (const table of [BREEDING.spontaneousMeanMs, BREEDING.pairMs, BREEDING.pairChance, BREEDING.growMs]) expect(table).toHaveLength(4);
    expect(BREEDING.spontaneousMeanMs[3]).toBe(Infinity);
  });
});

describe('drain times', () => {
  it('follow the species', () => {
    const MIN = 60_000;
    expect(getSpecies('camel').drainMs.water).toBe(480 * MIN);
    expect(getSpecies('bactrian_camel').drainMs.water).toBe(480 * MIN);
    expect(getSpecies('hippo').drainMs.water).toBeLessThan(150 * MIN);
    expect(getSpecies('panda').drainMs.feed).toBeLessThan(300 * MIN);
    expect(getSpecies('tiger').feedUnits).toBe(4);
    expect(getSpecies('lion').feedUnits).toBe(4);
  });
});

describe('species values', () => {
  it('head count follows size and group', () => {
    const count = (id: string) => getSpecies(id).maxAdults;
    expect([count('meerkat'), count('raccoon'), count('zebra'), count('donkey'), count('lion'), count('tiger')]).toEqual([10, 8, 6, 5, 4, 3]);
  });

  it('a full habitat is worth its unlock level, not its size', () => {
    for (const s of ALL_SPECIES) {
      const factor = s.valueFactor;
      expect(Math.abs(s.cost * s.maxAdults - habitatCostAt(s.unlockLevel) * factor), s.id).toBeLessThanOrEqual(s.maxAdults);
      expect(Math.abs(s.attractiveness * s.maxAdults - habitatAttractivenessAt(s.unlockLevel) * factor), s.id).toBeLessThanOrEqual(0.05 * s.maxAdults);
      for (const c of CARE_TYPES) {
        const expected = (habitatXpPerMinuteAt(s.unlockLevel) * factor * CARE_XP_SHARE[c] * Math.sqrt((s.drainMs[c] / MIN) * CARE_XP_DRAIN_REF_MIN[c])) / s.maxAdults;
        expect(Math.abs(s.xp[c] - Math.max(1, expected)), `${s.id} ${c}`).toBeLessThanOrEqual(0.5);
      }
    }
  });

  // Under steady care each care pays its share of the full habitat's XP a minute at its own median drain, so the
  // square root weighs species against each other, not cuddling against feeding.
  it('each care pays its share at the median drain of that care', () => {
    const median = (xs: number[]) => {
      const sorted = [...xs].sort((a, b) => a - b);
      const mid = sorted.length / 2;
      return sorted.length % 2 ? sorted[Math.floor(mid)]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
    };
    for (const c of CARE_TYPES) {
      const paid = median(
        ALL_SPECIES.filter((s) => s.unlockLevel >= 10).map(
          (s) => (s.xp[c] * s.maxAdults) / (s.drainMs[c] / MIN) / (habitatXpPerMinuteAt(s.unlockLevel) * s.valueFactor),
        ),
      );
      expect(paid / CARE_XP_SHARE[c], c).toBeGreaterThan(0.85);
      expect(paid / CARE_XP_SHARE[c], c).toBeLessThan(1.15);
    }
  });

  it('a slower drain pays more per care, by its square root', () => {
    // Two made-up species that differ only in how fast the water drains: 480 min against 120 min.
    const base = { ...getSpecies('camel'), valueFactor: 1 };
    const slow = deriveSpecies({ ...base, drainMs: { ...base.drainMs, water: 480 * MIN } });
    const fast = deriveSpecies({ ...base, drainMs: { ...base.drainMs, water: 120 * MIN } });
    expect(slow.xp.water / fast.xp.water).toBeCloseTo(2, 1);
  });

  it('values grow with the unlock level', () => {
    for (let level = 1; level < 40; level++) {
      expect(habitatCostAt(level + 1)).toBeGreaterThan(habitatCostAt(level));
      expect(habitatAttractivenessAt(level + 1)).toBeGreaterThan(habitatAttractivenessAt(level));
      expect(habitatXpPerMinuteAt(level + 1)).toBeGreaterThan(habitatXpPerMinuteAt(level));
    }
  });

  it('portions follow size', () => {
    expect(getSpecies('meerkat').feedUnits).toBe(1);
    expect(getSpecies('tiger').feedUnits).toBe(4);
    for (const id of ['cheetah', 'leopard', 'snow_leopard', 'hyena']) expect(getSpecies(id).feedUnits, id).toBe(3);
  });
});

describe('shop income curve', () => {
  const lastSpecies = Math.max(...ALL_SPECIES.map((s) => s.unlockLevel));
  const perTileHour = (s: ShopDef) => (s.earn / (s.periodMs / HOUR_MS)) / (s.size * s.size);
  const base = (s: ShopDef) => perTileHour(s) / (s.size === 2 ? SHOP_BIG_BONUS : 1);
  const byLevel = [...ALL_SHOPS].sort((a, b) => a.unlockLevel - b.unlockLevel);
  it('the 1x1 base per tile rises with the unlock level', () => {
    for (let i = 1; i < byLevel.length; i++) expect(base(byLevel[i]!), byLevel[i]!.id).toBeGreaterThan(base(byLevel[i - 1]!));
  });
  it('every cycle divides the accrual cap, so a capped shop loses no part of a cycle', () => {
    for (const s of ALL_SHOPS) expect(SHOP_ACCRUAL_CAP_MS % s.periodMs, s.id).toBe(0);
  });
  it('the 1x1 base per tile of the capped income rises with the unlock level', () => {
    // What a shop pays when collected at the cap (pendingShop): whole cycles only.
    const capped = (s: ShopDef) => Math.floor(SHOP_ACCRUAL_CAP_MS / s.periodMs) * s.earn;
    const cappedBase = (s: ShopDef) => capped(s) / (s.size * s.size) / (s.size === 2 ? SHOP_BIG_BONUS : 1);
    for (let i = 1; i < byLevel.length; i++) {
      expect(cappedBase(byLevel[i]!), byLevel[i]!.id).toBeGreaterThan(cappedBase(byLevel[i - 1]!));
    }
  });
  it('a 2x2 shop earns 1.5 times the base per tile', () => {
    for (const s of ALL_SHOPS.filter((d) => d.size === 2))
      expect(perTileHour(s) / shopEarnPerTileHour(s.unlockLevel), s.id).toBeCloseTo(SHOP_BIG_BONUS, 2);
  });
  it('the growth slows after the last species', () => {
    const f = shopEarnPerTileHour;
    expect(f(lastSpecies + 1) / f(lastSpecies)).toBeLessThan(f(lastSpecies) / f(lastSpecies - 1));
  });
  it('a shop pays its price back in SHOP_PAYBACK_HOURS', () => {
    for (const s of ALL_SHOPS) expect(s.cost, s.id).toBe(Math.round((s.earn * HOUR_MS * SHOP_PAYBACK_HOURS) / s.periodMs));
  });
  it('from level 16 a new shop type opens at most 3 levels after the previous one, up to level 58', () => {
    const levels = ALL_SHOPS.map((s) => s.unlockLevel).filter((l) => l >= 16).sort((a, b) => a - b);
    for (let i = 1; i < levels.length; i++) expect(levels[i]! - levels[i - 1]!).toBeLessThanOrEqual(3);
    expect(levels.at(-1)).toBeGreaterThanOrEqual(58);
  });
});

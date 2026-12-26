import { describe, expect, it } from 'vitest';
import { ALL_SPECIES, EQUIPMENT_KINDS, type EquipmentKind } from '../data';
import { EQUIPMENT_RADIUS } from './equipment';
import { DECKS, equipmentUse, jumpPoint, leanLift, type Body, type Use } from './equipmentUse';
import { fenceHalfSize } from './fence';
import { equipmentPlace } from './habitatProps';
import { MODELS, modelHeight } from './models';
import { seeded } from './random';
import { animalArea } from './wander';

const [HW, HD] = fenceHalfSize(2, 2);
const none: ReadonlySet<string> = new Set();

const bodyOf = (speciesId: string): Body => {
  const s = ALL_SPECIES.find((x) => x.id === speciesId)!;
  const def = MODELS[s.model]!;
  return { length: def.length, height: modelHeight(def), climbs: s.favourite === 'climber' };
};
const HOME = { id: 1, defId: 'savanna' };
const useOf = (kind: EquipmentKind, speciesId: string, taken = none, seed = 1) => {
  const body = bodyOf(speciesId);
  return equipmentUse(kind, equipmentPlace(kind, HOME, HW, HD), body, animalArea(HW, HD, body.length), taken, seeded(seed));
};
const acts = (kind: EquipmentKind, speciesId: string) =>
  new Set(Array.from({ length: 30 }, (_, i) => useOf(kind, speciesId, none, i)).map((u) => `${u!.act}${u!.deck ? ' deck' : u!.lean ? ' lean' : ''}`));

describe('equipmentUse', () => {
  it('gives every species something to do at every piece, inside the fence', () => {
    for (const s of ALL_SPECIES)
      for (const kind of EQUIPMENT_KINDS)
        for (let seed = 0; seed < 10; seed++) {
          const use = useOf(kind, s.id, none, seed);
          const name = `${s.id} at ${kind}`;
          expect(use, name).not.toBeNull();
          expect(Math.abs(use!.x), name).toBeLessThan(HW);
          expect(Math.abs(use!.z), name).toBeLessThan(HD);
        }
  });

  it('small animals wade and climb, larger climbers put their front on the frame, and the rest stand beside', () => {
    expect(acts('pool', 'raccoon')).toEqual(new Set(['wade', 'drink']));
    expect(acts('pool', 'elephant')).toEqual(new Set(['drink']));
    expect(acts('climber', 'goat')).toEqual(new Set(['climb deck']));
    expect(acts('climber', 'panda')).toEqual(new Set(['climb lean']));
    expect(acts('climber', 'elephant')).toEqual(new Set(['watch']));
  });

  it('a zebra fits under the shelter and a giraffe looks away from it at its side', () => {
    const place = equipmentPlace('shelter', HOME, HW, HD);
    expect(useOf('shelter', 'zebra')).toMatchObject({ ...place, act: 'rest' });
    const giraffe = useOf('shelter', 'giraffe')!;
    const away = (giraffe.x - place.x) * Math.sin(giraffe.look!) + (giraffe.z - place.z) * Math.cos(giraffe.look!);
    expect(away).toBeGreaterThan(0);
  });

  it('gives a spot to one animal at a time', () => {
    const taken = new Set<string>();
    const uses: Use[] = [];
    for (let use = useOf('climber', 'raccoon', taken); use; use = useOf('climber', 'raccoon', taken)) {
      taken.add(use.spot);
      uses.push(use);
    }
    expect(new Set(uses.map((u) => u.deck!.top))).toEqual(new Set(DECKS.map((d) => d.top)));
    expect(uses).toHaveLength(DECKS.length);
    expect(useOf('shelter', 'zebra', new Set(['under0']))).toBeNull();
  });

  it('an animal on a deck stands within the foot of the frame', () => {
    for (const d of DECKS) expect(Math.hypot(d.at, d.at)).toBeLessThan(EQUIPMENT_RADIUS);
  });
});

describe('jumpPoint and leanLift', () => {
  it('a jump starts and ends where it should and rises above both', () => {
    const a = { x: 0, y: 0, z: 0 };
    const b = { x: 1, y: 0.4, z: -1 };
    expect(jumpPoint(a, b, 0)).toEqual(a);
    expect(jumpPoint(a, b, 1.5)).toEqual(b);
    expect(jumpPoint(a, b, 0.7).y).toBeGreaterThan(0.4 * 0.7);
  });

  it('raises the front feet to the low deck while the hind feet stay on the ground', () => {
    const { lean } = useOf('climber', 'panda')!;
    // The middle of the body is lifted by half of what the front feet are.
    expect(2 * leanLift(bodyOf('panda').length, lean!)).toBeCloseTo(DECKS[0].top);
  });
});

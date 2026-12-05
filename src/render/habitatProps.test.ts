import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_HABITATS } from '../data';
import { fenceHalfSize } from './fence';
import {
  HABITAT_PROPS,
  PROP_MAX_RADIUS,
  PROP_SCALE_VARIATION,
  WATER_HABITATS,
  WATER_PROPS,
  habitatPieces,
  habitatProps,
  habitatWater,
} from './habitatProps';
import { PROPS } from './props';
import { CAMERA_AZIMUTH } from './view';
import { ANIMAL_FENCE_MARGIN } from './wander';

const PUBLIC_DIR = join(process.cwd(), 'public');
const IDS = Array.from({ length: 50 }, (_, i) => i + 1);

describe('habitatProps', () => {
  it('is deterministic per habitat id', () => {
    const [hw, hd] = fenceHalfSize(2, 2);
    expect(habitatProps(7, 'swamp', hw, hd)).toEqual(habitatProps(7, 'swamp', hw, hd));
    expect(habitatProps(7, 'swamp', hw, hd)).not.toEqual(habitatProps(8, 'swamp', hw, hd));
  });

  // Every habitat size the catalog has (HabitatDef.size), for every type.
  it('keeps every prop inside the fence and in the outer band no animal origin enters', () => {
    for (const def of ALL_HABITATS) {
      const [hw, hd] = fenceHalfSize(def.size, def.size);
      for (const id of IDS) {
        for (const p of habitatProps(id, def.id, hw, hd)) {
          expect(Math.abs(p.x) + p.radius).toBeLessThanOrEqual(hw);
          expect(Math.abs(p.z) + p.radius).toBeLessThanOrEqual(hd);
          expect(Math.abs(p.x) - p.radius >= hw - ANIMAL_FENCE_MARGIN || Math.abs(p.z) - p.radius >= hd - ANIMAL_FENCE_MARGIN).toBe(true);
        }
      }
    }
  });

  it('never overlaps two props', () => {
    for (const def of ALL_HABITATS) {
      const [hw, hd] = fenceHalfSize(def.size, def.size);
      for (const id of IDS) {
        const props = habitatProps(id, def.id, hw, hd);
        for (const [i, a] of props.entries())
          for (const b of props.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(a.radius + b.radius);
      }
    }
  });

  it('places some of every kind of the type across habitats', () => {
    for (const def of ALL_HABITATS) {
      const [hw, hd] = fenceHalfSize(def.size, def.size);
      const seen = new Set(IDS.flatMap((id) => habitatProps(id, def.id, hw, hd).map((p) => p.prop)));
      expect([...seen].sort(), def.id).toEqual([...(HABITAT_PROPS[def.id] ?? [])].sort());
      for (const id of IDS) expect(habitatProps(id, def.id, hw, hd).length, `${def.id} ${id}`).toBeGreaterThanOrEqual(6);
    }
  });

  it('every habitat type has props and every prop has a file', () => {
    for (const def of ALL_HABITATS) {
      const kinds = HABITAT_PROPS[def.id] ?? [];
      expect(kinds.length, def.id).toBeGreaterThan(0);
      for (const kind of kinds) {
        const prop = PROPS[kind];
        expect(prop, kind).toBeDefined();
        expect(existsSync(join(PUBLIC_DIR, prop?.url ?? '')), kind).toBe(true);
      }
    }
    expect(Object.keys(HABITAT_PROPS).sort()).toEqual(ALL_HABITATS.map((h) => h.id).sort());
  });

  // Only the habitat props stand in the band; other PROPS (scenery, shops) may be wider.
  it('every habitat prop foot fits half the outer band at its largest scale', () => {
    for (const kind of new Set(Object.values(HABITAT_PROPS).flat())) {
      const p = PROPS[kind];
      expect(p, kind).toBeDefined();
      expect((p?.rawRadius ?? Infinity) * (p?.scale ?? 1) * (1 + PROP_SCALE_VARIATION), kind).toBeLessThanOrEqual(PROP_MAX_RADIUS);
    }
  });
});

describe('habitatWater', () => {
  it('lies in the outer band of the water habitats only', () => {
    for (const def of ALL_HABITATS) {
      const [hw, hd] = fenceHalfSize(def.size, def.size);
      for (const id of IDS) {
        const w = habitatWater(id, def.id, hw, hd);
        expect(w !== null, def.id).toBe(WATER_HABITATS.has(def.id));
        if (!w) continue;
        expect(w.width).toBe(ANIMAL_FENCE_MARGIN);
        // The strip's long side runs along x unless it is turned a quarter.
        const alongX = w.rotY === 0;
        const [halfX, halfZ] = alongX ? [w.length / 2, w.width / 2] : [w.width / 2, w.length / 2];
        expect(Math.abs(w.x) + halfX).toBeLessThanOrEqual(hw + 1e-9);
        expect(Math.abs(w.z) + halfZ).toBeLessThanOrEqual(hd + 1e-9);
        const inner = alongX ? Math.abs(w.z) - halfZ : Math.abs(w.x) - halfX;
        expect(inner).toBeCloseTo((alongX ? hd : hw) - ANIMAL_FENCE_MARGIN, 9);
      }
    }
  });

  it('lies on a side facing the camera, so the fence and animals do not hide it', () => {
    for (const defId of WATER_HABITATS) {
      const [hw, hd] = fenceHalfSize(2, 2);
      for (const id of IDS) {
        const w = habitatWater(id, defId, hw, hd)!;
        expect(w.x * Math.sin(CAMERA_AZIMUTH) + w.z * Math.cos(CAMERA_AZIMUTH), `${defId} ${id}`).toBeGreaterThan(0);
      }
    }
  });

  it('carries the floating props, and the land props keep off it', () => {
    for (const defId of WATER_HABITATS) {
      const def = ALL_HABITATS.find((h) => h.id === defId)!;
      const [hw, hd] = fenceHalfSize(def.size, def.size);
      for (const id of IDS) {
        const w = habitatWater(id, defId, hw, hd)!;
        const alongX = w.rotY === 0;
        const [halfX, halfZ] = alongX ? [w.length / 2, w.width / 2] : [w.width / 2, w.length / 2];
        const props = habitatProps(id, defId, hw, hd);
        for (const p of props.filter((q) => WATER_PROPS.has(q.prop))) {
          expect(Math.abs(p.x - w.x) + p.radius).toBeLessThanOrEqual(halfX + 1e-9);
          expect(Math.abs(p.z - w.z) + p.radius).toBeLessThanOrEqual(halfZ + 1e-9);
        }
        for (const p of props.filter((q) => !WATER_PROPS.has(q.prop))) {
          // Distance from the prop's center to the strip rectangle (0 inside it).
          const dx = Math.max(0, Math.abs(p.x - w.x) - halfX);
          const dz = Math.max(0, Math.abs(p.z - w.z) - halfZ);
          expect(Math.hypot(dx, dz) + 1e-9, `${defId} ${id} ${p.prop}`).toBeGreaterThanOrEqual(p.radius);
        }
      }
    }
  });
});

describe('habitatPieces', () => {
  it('groups the props of all habitats by kind in world coordinates', () => {
    const habitats = [
      { id: 1, kind: 'habitat' as const, defId: 'swamp', x: 0, y: 0 },
      { id: 2, kind: 'habitat' as const, defId: 'meadow', x: 4, y: 0 },
    ];
    const { props, water } = habitatPieces(habitats, 0.01);
    const total = [...props.values()].reduce((n, l) => n + l.length, 0);
    const [hw, hd] = fenceHalfSize(2, 2);
    expect(total).toBe(habitatProps(1, 'swamp', hw, hd).length + habitatProps(2, 'meadow', hw, hd).length);
    expect(water.map((w) => w.habitatId)).toEqual([1]);
    for (const kind of props.keys()) expect([...HABITAT_PROPS.swamp!, ...HABITAT_PROPS.meadow!]).toContain(kind);
  });
});

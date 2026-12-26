import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_HABITATS, EQUIPMENT_KINDS } from '../data';
import { equipmentUrl } from '../ui/icons';
import { EQUIPMENT_PROPS, EQUIPMENT_RADIUS } from './equipment';
import { fenceHalfSize } from './fence';
import { TRAY_RADIUS, trayPlace } from './foodPile';
import { equipmentPlace, habitatPieces, habitatWater } from './habitatProps';
import { propDef } from './props';
import { tilesCenter } from './tiles';
import { alongView } from './view';
import { footprint } from '../game';

const [HW, HD] = fenceHalfSize(2, 2);

describe('equipment', () => {
  it('every piece has a model within EQUIPMENT_RADIUS and a picture', () => {
    for (const kind of EQUIPMENT_KINDS) {
      const def = propDef(EQUIPMENT_PROPS[kind]);
      expect(def.rawRadius * def.scale, kind).toBeLessThanOrEqual(EQUIPMENT_RADIUS);
      expect(existsSync(join(process.cwd(), 'public', equipmentUrl(kind))), kind).toBe(true);
    }
  });

  it('stands inside the fence, clear of the tray and the water, and the tall ones away from the camera', () => {
    const places = EQUIPMENT_KINDS.flatMap((kind) =>
      ALL_HABITATS.flatMap(({ id: defId }) => Array.from({ length: 20 }, (_, i) => ({ kind, defId, id: i + 1, ...equipmentPlace(kind, { id: i + 1, defId }, HW, HD) }))),
    );
    for (const { kind, defId, id, x, z } of places) {
      const name = `${kind} in ${defId} ${id}`;
      expect(Math.max(Math.abs(x) - HW, Math.abs(z) - HD) + EQUIPMENT_RADIUS, name).toBeLessThanOrEqual(0);
      const tray = trayPlace({ id, defId }, HW, HD);
      expect(Math.hypot(tray.x - x, tray.z - z), name).toBeGreaterThan(TRAY_RADIUS + EQUIPMENT_RADIUS);
      const w = habitatWater(id, defId, HW, HD);
      const toWater = w ? (w.rotY === 0 ? w.z - z : w.x - x) - w.width / 2 : Infinity;
      expect(toWater, name).toBeGreaterThan(EQUIPMENT_RADIUS);
      expect(kind === 'pool' ? -1 : alongView(x, z), name).toBeLessThan(0);
    }
  });

  it('is drawn in its habitat with no other prop in its way', () => {
    for (let id = 1; id <= 20; id++) {
      const h = { id, kind: 'habitat' as const, defId: 'forest', x: 4, y: 6, equipment: { kind: 'pool' as const, cost: 1 } };
      const { props } = habitatPieces([h], 0);
      const [cx, , cz] = tilesCenter(footprint(h));
      const place = equipmentPlace('pool', h, HW, HD);
      const [pool] = props.get(EQUIPMENT_PROPS.pool)!;
      expect(pool!.pos).toEqual([cx + place.x, 0, cz + place.z]);
      for (const [kind, pieces] of props) {
        if (kind === EQUIPMENT_PROPS.pool) continue;
        for (const p of pieces) {
          const gap = Math.hypot(p.pos[0] - pool!.pos[0], p.pos[2] - pool!.pos[2]) - propDef(kind).rawRadius * p.scale;
          expect(gap, `habitat ${id}: ${kind}`).toBeGreaterThanOrEqual(EQUIPMENT_RADIUS - 1e-9);
        }
      }
    }
  });
});

import { describe, expect, it } from 'vitest';
import { connectedObjectIds } from '../game';
import { migrate } from '../save/migrate';
import { STRESS_ANIMALS_PER_HABITAT, STRESS_HABITATS, buildStressSave } from './stressSave';

const NOW = 1_800_000_000_000;

describe('buildStressSave', () => {
  const { state, counts } = buildStressSave(NOW, 'stress-player', 7);

  it('produces a save that passes migrate unchanged', () => {
    expect(migrate(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });

  it('fits the target number of habitats, each with the target number of animals', () => {
    const habitats = state.objects.filter((o) => o.kind === 'habitat');
    expect(habitats).toHaveLength(STRESS_HABITATS);
    for (const h of habitats) expect(h.animals).toHaveLength(STRESS_ANIMALS_PER_HABITAT);
    expect(counts).toEqual({
      habitats: STRESS_HABITATS,
      animals: STRESS_HABITATS * STRESS_ANIMALS_PER_HABITAT,
      paths: state.objects.filter((o) => o.kind === 'path').length,
      shops: state.objects.filter((o) => o.kind === 'shop').length,
    });
    expect(counts.shops).toBeGreaterThan(0);
  });

  it('connects every object to the entrance by paths', () => {
    const connected = connectedObjectIds(state);
    for (const o of state.objects) expect(connected.has(o.id)).toBe(true);
  });

  it('is deterministic for the same inputs', () => {
    expect(buildStressSave(NOW, 'stress-player', 7).state).toEqual(state);
  });
});

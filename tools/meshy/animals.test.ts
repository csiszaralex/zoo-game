import { describe, expect, it } from 'vitest';
import { loadAnimals, loadRetextures } from './animals';

describe('loadAnimals (docs/art/animal-models.md)', () => {
  const animals = loadAnimals();

  it('reads all 40 animals with unique ids', () => {
    expect(animals).toHaveLength(40);
    expect(new Set(animals.map((a) => a.id)).size).toBe(40);
  });

  it('fills the template with the subject and the pose of the animal group', () => {
    const lion = animals.find((a) => a.id === 'lion');
    expect(lion?.rig).toBe('quadruped');
    expect(lion?.prompt).toContain('stylized lion with a big fluffy mane,');
    expect(lion?.prompt).toContain('standing on all four legs');
    const penguin = animals.find((a) => a.id === 'penguin');
    expect(penguin?.rig).toBe('biped');
    expect(penguin?.prompt).toContain('standing upright on two legs');
    expect(animals.every((a) => !a.prompt.includes('{'))).toBe(true);
  });

  it('has five animals in the first round', () => {
    expect(animals.filter((a) => a.round === 1).map((a) => a.id)).toEqual(['lion', 'giraffe', 'elephant', 'crocodile', 'penguin']);
  });
});

describe('loadRetextures (docs/art/meshy-prompts-phase2.md)', () => {
  const retextures = loadRetextures();

  it('reads every "base → new" prompt with its base model and the full prompt', () => {
    const white = retextures.find((r) => r.id === 'tiger_white');
    expect(white?.base).toBe('tiger');
    expect(white?.prompt).toMatch(/^cute low poly stylized white tiger, .* game asset texture$/);
    expect(new Set(retextures.map((r) => r.id)).size).toBe(retextures.length);
    expect(retextures.every((r) => r.prompt.length > 0 && r.prompt.length <= 800)).toBe(true);
  });
});

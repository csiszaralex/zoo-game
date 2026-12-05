import { afterEach, describe, expect, it, vi } from 'vitest';
import { ModelErrorBoundary } from './ModelErrorBoundary';

// No DOM in the tests, so the lifecycle methods are called the way React calls them after a child throws.
describe('ModelErrorBoundary', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('draws nothing once a child has thrown', () => {
    const boundary = new ModelErrorBoundary({ children: 'animals' });
    expect(boundary.render()).toBe('animals');
    boundary.state = ModelErrorBoundary.getDerivedStateFromError();
    expect(boundary.render()).toBeNull();
  });

  it('draws its fallback once a child has thrown', () => {
    const boundary = new ModelErrorBoundary({ children: 'model', fallback: 'click boxes' });
    expect(boundary.render()).toBe('model');
    boundary.state = ModelErrorBoundary.getDerivedStateFromError();
    expect(boundary.render()).toBe('click boxes');
  });

  it('warns once per error, however many habitats hit it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = new Error('Could not load /models/test-404.glb');
    for (let i = 0; i < 3; i++) new ModelErrorBoundary({ children: null }).componentDidCatch(error);
    new ModelErrorBoundary({ children: null }).componentDidCatch(new Error('Could not load /models/other-404.glb'));
    expect(warn).toHaveBeenCalledTimes(2);
  });
});

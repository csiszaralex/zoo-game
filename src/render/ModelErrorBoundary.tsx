import { Component, type ReactNode } from 'react';

/** Error messages already logged, so a model that fails in many habitats warns once. */
const warned = new Set<string>();

interface Props {
  children: ReactNode;
}

/**
 * Draws nothing in place of its children when they throw, for example when a model file fails to load (404,
 * network error): the rest of the scene keeps running. React catches render errors only in a class component.
 */
export class ModelErrorBoundary extends Component<Props, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    if (warned.has(message)) return;
    warned.add(message);
    console.warn(`Model not drawn: ${message}`);
  }

  override render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

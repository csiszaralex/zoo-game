import type { SyntheticEvent } from 'react';

const stop = (e: SyntheticEvent) => e.stopPropagation();

/**
 * For the interface drawn over the map (drei Html): it takes its own pointer events. R3F listens on the element drei puts
 * the labels in, so a click on them would otherwise also reach the map under them (a tile or object click, or a missed
 * click), and a press would start a camera drag.
 */
export const ISOLATE = { onPointerDown: stop, onPointerUp: stop, onClick: stop } as const;

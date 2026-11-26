import { useEffect, useState } from 'react';
import { Scene, type ObjectClickTarget, type Placement } from './render/Scene';
import { acquireSingleTabLock, loadGame } from './save/storage';
import { initGameStore, now, useGameStore } from './store/gameStore';

declare global {
  interface Window {
    /** Dev builds only: the game store, for dispatching commands from the console. */
    __zoo?: typeof useGameStore;
    /** Dev builds only: switches the scene into placement mode (null leaves it). */
    __zooSetPlacement?: (p: Placement | null) => void;
  }
}

type BootResult = 'ready' | 'locked';

let bootPromise: Promise<BootResult> | null = null;

/**
 * Lock, load and seed the store exactly once per page. Memoized at module level because StrictMode
 * runs effects twice in dev: a second lock request from the same tab would report the tab as locked.
 */
function boot(): Promise<BootResult> {
  bootPromise ??= (async (): Promise<BootResult> => {
    // Task 14 replaces these console warnings with on-screen messages.
    const locked = !(await acquireSingleTabLock(() => console.warn('The game is already open in another tab')));
    if (locked) return 'locked';
    const result = await loadGame(now());
    if (result.kind === 'corrupt') console.warn(`The save was unreadable; it was backed up to ${result.backupKey}`);
    initGameStore(result.state);
    return 'ready';
  })();
  return bootPromise;
}

const onTileClick = (x: number, y: number) => console.debug('tile click', x, y);
const onObjectClick = (target: ObjectClickTarget) => console.debug('object click', target);

export function App() {
  const [ready, setReady] = useState(false);
  const [placement, setPlacement] = useState<Placement | null>(null);

  useEffect(() => {
    let active = true;
    boot()
      .then((r) => {
        if (active && r === 'ready') setReady(true);
      })
      .catch((err: unknown) => console.error('Starting the game failed', err));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.__zoo = useGameStore;
    window.__zooSetPlacement = setPlacement;
    return () => {
      delete window.__zoo;
      delete window.__zooSetPlacement;
    };
  }, []);

  if (!ready) return <div className="h-screen w-screen" />;
  return (
    <div className="h-screen w-screen">
      <Scene onTileClick={onTileClick} onObjectClick={onObjectClick} placement={placement} />
    </div>
  );
}

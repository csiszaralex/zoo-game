import { useCallback, useEffect, useState } from 'react';
import { Scene, type ObjectClickTarget, type Placement } from './render/Scene';
import { acquireSingleTabLock, loadGame } from './save/storage';
import { initGameStore, now, useGameStore } from './store/gameStore';
import { BuildMenu, PlacementBar } from './ui/BuildMenu';
import { runCommand } from './ui/command';
import { HabitatPanel } from './ui/HabitatPanel';
import { Hud } from './ui/Hud';
import { StockPanel } from './ui/StockPanel';
import { Toasts } from './ui/Toasts';

declare global {
  interface Window {
    /** Dev builds only: the game store, for dispatching commands from the console. */
    __zoo?: typeof useGameStore;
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

/** The side panel on screen; at most one at a time. */
type OpenPanel = { kind: 'build' } | { kind: 'stock' } | { kind: 'habitat'; id: number } | null;

/** Path painting skips tiles that already hold a path: dragging along an existing path is not an error. */
function hasPath(x: number, y: number): boolean {
  return useGameStore.getState().state.objects.some((o) => o.kind === 'path' && o.x === x && o.y === y);
}

export function App() {
  const [ready, setReady] = useState(false);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const [panel, setPanel] = useState<OpenPanel>(null);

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
    return () => {
      delete window.__zoo;
    };
  }, []);

  // A habitat panel closes when its habitat leaves the game state (sold, or a different state loaded).
  useEffect(
    () =>
      useGameStore.subscribe(({ state }) =>
        setPanel((p) =>
          p?.kind === 'habitat' && !state.objects.some((o) => o.id === p.id && o.kind === 'habitat') ? null : p,
        ),
      ),
    [],
  );

  // Escape leaves placement mode, otherwise closes the open panel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (placement) setPlacement(null);
      else setPanel(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [placement]);

  // Placement stays on after a place, so several can be placed in a row.
  const onTileClick = useCallback(
    (x: number, y: number) => {
      if (placement?.kind === 'path') runCommand({ type: 'place', kind: 'path', x, y });
      else if (placement) runCommand({ type: 'place', kind: placement.kind, defId: placement.defId, x, y });
      else setPanel(null);
    },
    [placement],
  );
  const onTilePaint = useCallback((x: number, y: number) => {
    if (!hasPath(x, y)) runCommand({ type: 'place', kind: 'path', x, y });
  }, []);
  // A shop or the main building collects; a habitat opens its panel; decor and paths do nothing.
  const onObjectClick = useCallback((target: ObjectClickTarget) => {
    const obj = target === 'main' ? null : useGameStore.getState().state.objects.find((o) => o.id === target);
    if (target === 'main' || obj?.kind === 'shop') runCommand({ type: 'collect', target });
    else if (obj?.kind === 'habitat') setPanel({ kind: 'habitat', id: obj.id });
  }, []);

  const closePanel = useCallback(() => setPanel(null), []);
  const pick = useCallback((p: Placement) => {
    setPanel(null);
    setPlacement(p);
  }, []);

  if (!ready) return <div className="h-screen w-screen" />;
  return (
    <div className="relative h-screen w-screen overflow-hidden select-none">
      <Scene onTileClick={onTileClick} onTilePaint={onTilePaint} onObjectClick={onObjectClick} placement={placement} />
      <div className="pointer-events-none absolute inset-0">
        <Hud onBuild={() => setPanel({ kind: 'build' })} onStock={() => setPanel({ kind: 'stock' })} />
        {panel?.kind === 'build' && <BuildMenu onPick={pick} onClose={closePanel} />}
        {panel?.kind === 'stock' && <StockPanel onClose={closePanel} />}
        {panel?.kind === 'habitat' && <HabitatPanel key={panel.id} habitatId={panel.id} onClose={closePanel} />}
        {placement && <PlacementBar placement={placement} onExit={() => setPlacement(null)} />}
        <Toasts />
      </div>
    </div>
  );
}

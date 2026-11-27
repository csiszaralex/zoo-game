import { useCallback, useEffect, useState } from 'react';
import { Scene, type ObjectClickTarget, type Placement } from './render/Scene';
import { boot, type BootResult } from './boot';
import { t } from './i18n/t';
import { useGameStore } from './store/gameStore';
import { Button } from './ui/Button';
import { BuildMenu, PlacementBar } from './ui/BuildMenu';
import { runCommand } from './ui/command';
import { HabitatPanel } from './ui/HabitatPanel';
import { Hud } from './ui/Hud';
import { SettingsPanel } from './ui/SettingsPanel';
import { StockPanel } from './ui/StockPanel';
import { Toasts } from './ui/Toasts';

declare global {
  interface Window {
    /** Dev builds only: the game store, for dispatching commands from the console. */
    __zoo?: typeof useGameStore;
  }
}

/** The side panel on screen; at most one at a time. */
type OpenPanel = { kind: 'build' } | { kind: 'stock' } | { kind: 'settings' } | { kind: 'habitat'; id: number } | null;

/** Path painting skips tiles that already hold a path: dragging along an existing path is not an error. */
function hasPath(x: number, y: number): boolean {
  return useGameStore.getState().state.objects.some((o) => o.kind === 'path' && o.x === x && o.y === y);
}

export function App() {
  const [booted, setBooted] = useState<BootResult | null>(null);
  const [corruptKey, setCorruptKey] = useState<string | null>(null);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const [panel, setPanel] = useState<OpenPanel>(null);

  useEffect(() => {
    let active = true;
    boot()
      .then((r) => {
        if (!active) return;
        setBooted(r);
        if (r.kind === 'ready') setCorruptKey(r.corruptBackupKey);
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

  if (booted?.kind === 'locked') return <LockedScreen />;
  if (!booted) return <div className="h-screen w-screen" />;
  return (
    <div className="relative h-screen w-screen overflow-hidden select-none">
      <Scene onTileClick={onTileClick} onTilePaint={onTilePaint} onObjectClick={onObjectClick} placement={placement} />
      <div className="pointer-events-none absolute inset-0">
        <Hud
          onBuild={() => setPanel({ kind: 'build' })}
          onStock={() => setPanel({ kind: 'stock' })}
          onSettings={() => setPanel({ kind: 'settings' })}
        />
        {panel?.kind === 'build' && <BuildMenu onPick={pick} onClose={closePanel} />}
        {panel?.kind === 'stock' && <StockPanel onClose={closePanel} />}
        {panel?.kind === 'settings' && <SettingsPanel onClose={closePanel} />}
        {panel?.kind === 'habitat' && <HabitatPanel key={panel.id} habitatId={panel.id} onClose={closePanel} />}
        {placement && <PlacementBar placement={placement} onExit={() => setPlacement(null)} />}
        <Toasts />
        {corruptKey && <CorruptSaveNotice backupKey={corruptKey} onDismiss={() => setCorruptKey(null)} />}
      </div>
    </div>
  );
}

/** Shown instead of the game when another tab holds the single-tab lock; the game is not started here. */
function LockedScreen() {
  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center gap-2 bg-stone-100 p-6 text-center text-stone-800">
      <p className="text-xl font-bold">{t('boot.locked')}</p>
      <p className="text-sm text-stone-500">{t('boot.lockedHint')}</p>
    </div>
  );
}

/** Start-up notice that the stored save was unreadable, naming the IndexedDB key it was backed up to. */
function CorruptSaveNotice({ backupKey, onDismiss }: { backupKey: string; onDismiss: () => void }) {
  return (
    <div className="pointer-events-auto absolute inset-x-2 bottom-2 mx-auto flex max-w-xl flex-wrap items-center gap-3 rounded-xl bg-amber-100 p-3 text-sm text-stone-800 shadow-lg">
      <p className="flex-1">{t('boot.corrupt', { key: backupKey })}</p>
      <Button onClick={onDismiss}>{t('boot.dismiss')}</Button>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Scene, type ObjectClickTarget, type Placement } from './render/Scene';
import { placeCommand } from './render/placement';
import { boot, type BootResult } from './boot';
import type { StockItem } from './data';
import type { GameState } from './game';
import { t } from './i18n/t';
import { useGameStore } from './store/gameStore';
import { Button } from './ui/Button';
import { BuildMenu, DemolishBar, MoveBar, PlacementBar } from './ui/BuildMenu';
import { runCommand } from './ui/command';
import { AnimalPanel } from './ui/AnimalPanel';
import { animalHome } from './ui/animalInfo';
import { HabitatPanel } from './ui/HabitatPanel';
import { LevelUpDialog } from './ui/LevelUpDialog';
import { ActionDock, Hud } from './ui/Hud';
import { NO_MODE, demolishCommand, isOnPicked, moveTarget, placementOf, toggleDemolish, toggleMove, type Mode } from './ui/mode';
import { SettingsPanel } from './ui/SettingsPanel';
import { StockPanel } from './ui/StockPanel';
import { Toasts } from './ui/Toasts';

declare global {
  interface Window {
    /** Dev builds only: the game store, for dispatching commands from the console. */
    __zoo?: typeof useGameStore;
  }
}

/** The side panel on screen; at most one at a time. The stock panel's `focus` is the item it scrolls to and rings. */
type OpenPanel =
  | { kind: 'build' }
  | { kind: 'stock'; focus?: StockItem }
  | { kind: 'settings' }
  | { kind: 'habitat'; id: number }
  | { kind: 'animal'; habitatId: number; animalId: number }
  | null;

const hasHabitat = (state: GameState, id: number) => state.objects.some((o) => o.id === id && o.kind === 'habitat');

/**
 * The panel after the game state changed: a habitat panel closes once its habitat is gone. An animal sheet follows
 * its animal into another habitat (moved); once the animal is gone (sold) the habitat panel comes back, and once
 * the habitat is gone too, everything closes.
 */
function followState(p: OpenPanel, state: GameState): OpenPanel {
  if (p?.kind === 'habitat') return hasHabitat(state, p.id) ? p : null;
  if (p?.kind !== 'animal') return p;
  const home = animalHome(state, p.animalId);
  if (home) return home.id === p.habitatId ? p : { ...p, habitatId: home.id };
  return hasHabitat(state, p.habitatId) ? { kind: 'habitat', id: p.habitatId } : null;
}

/** Path painting skips tiles that already hold a path: dragging along an existing path is not an error. */
function hasPath(x: number, y: number): boolean {
  return useGameStore.getState().state.objects.some((o) => o.kind === 'path' && o.x === x && o.y === y);
}

export function App() {
  const [booted, setBooted] = useState<BootResult | null>(null);
  const [corruptKey, setCorruptKey] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>(NO_MODE);
  const placement = placementOf(mode);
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

  useEffect(() => useGameStore.subscribe(({ state }) => setPanel((p) => followState(p, state))), []);

  // Escape leaves placement, demolish or move mode, otherwise closes the open panel. An Escape already taken (the HUD level
  // details box closing, LevelBadge) does neither.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (mode.kind !== 'none') setMode(NO_MODE);
      else setPanel(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode]);

  // Placement stays on after a place, so several can be placed in a row; a successful move drops the picked object
  // and move mode waits for the next one, as does a tap on the picked object itself. Scene never calls this while
  // placing a path: paths are painted through onTilePaint.
  const onTileClick = useCallback(
    (x: number, y: number) => {
      const picked = mode.kind === 'move' ? mode.placement : null;
      if (!placement) setPanel(null);
      else if (picked && isOnPicked(picked, useGameStore.getState().state, x, y)) {
        setMode({ kind: 'move', placement: null });
      } else if (runCommand(placeCommand(placement, x, y)) && mode.kind === 'move') {
        setMode({ kind: 'move', placement: null });
      }
    },
    [placement, mode],
  );
  const onTilePaint = useCallback((x: number, y: number) => {
    if (!hasPath(x, y)) runCommand({ type: 'place', kind: 'path', x, y });
  }, []);
  // Demolish mode sells the clicked object (not the main building); move mode picks it (not the main building or a
  // path). Otherwise a shop or the main building collects, a habitat opens its panel, decor and paths do nothing.
  const onObjectClick = useCallback(
    (target: ObjectClickTarget) => {
      if (mode.kind === 'demolish') {
        const cmd = demolishCommand(target);
        if (cmd) runCommand(cmd);
        return;
      }
      if (mode.kind === 'move') {
        const picked = moveTarget(target, useGameStore.getState().state);
        if (picked) setMode({ kind: 'move', placement: picked });
        return;
      }
      const obj = target === 'main' ? null : useGameStore.getState().state.objects.find((o) => o.id === target);
      if (target === 'main' || obj?.kind === 'shop') runCommand({ type: 'collect', target });
      else if (obj?.kind === 'habitat') setPanel({ kind: 'habitat', id: obj.id });
    },
    [mode],
  );

  const closePanel = useCallback(() => setPanel(null), []);
  const pick = useCallback((p: Placement) => {
    setPanel(null);
    setMode({ kind: 'place', placement: p });
  }, []);
  const onDemolish = useCallback(() => {
    setPanel(null);
    setMode(toggleDemolish);
  }, []);
  const onMove = useCallback(() => {
    setPanel(null);
    setMode(toggleMove);
  }, []);
  const exitMode = useCallback(() => setMode(NO_MODE), []);

  if (booted?.kind === 'locked') return <LockedScreen />;
  if (!booted) return <div className="h-screen w-screen" />;
  return (
    <div className="relative h-screen w-screen overflow-hidden select-none">
      <Scene onTileClick={onTileClick} onTilePaint={onTilePaint} onObjectClick={onObjectClick} placement={placement} />
      {/* The HUD sits in the flow, so when it wraps on a narrow screen the area under it (panels, dock, toasts) shrinks with it. */}
      <div className="pointer-events-none absolute inset-0 flex flex-col">
        <Hud onStockItem={(item) => setPanel({ kind: 'stock', focus: item })} />
        <div className="relative min-h-0 flex-1">
          <ActionDock
            onBuild={() => setPanel({ kind: 'build' })}
            onDemolish={onDemolish}
            demolishing={mode.kind === 'demolish'}
            onMove={onMove}
            moving={mode.kind === 'move'}
            onStock={() => setPanel({ kind: 'stock' })}
            onSettings={() => setPanel({ kind: 'settings' })}
          />
          {panel?.kind === 'build' && <BuildMenu onPick={pick} onClose={closePanel} />}
          {panel?.kind === 'stock' && <StockPanel focus={panel.focus} onClose={closePanel} />}
          {panel?.kind === 'settings' && <SettingsPanel onClose={closePanel} />}
          {panel?.kind === 'habitat' && (
            <HabitatPanel
              key={panel.id}
              habitatId={panel.id}
              onOpenAnimal={(animalId) => setPanel({ kind: 'animal', habitatId: panel.id, animalId })}
              onClose={closePanel}
            />
          )}
          {panel?.kind === 'animal' && (
            <AnimalPanel
              key={panel.animalId}
              habitatId={panel.habitatId}
              animalId={panel.animalId}
              onBack={() => setPanel({ kind: 'habitat', id: panel.habitatId })}
              onClose={closePanel}
            />
          )}
          {mode.kind === 'place' && <PlacementBar placement={mode.placement} onExit={exitMode} />}
          {mode.kind === 'move' && <MoveBar picked={mode.placement} onExit={exitMode} />}
          {mode.kind === 'demolish' && <DemolishBar onExit={exitMode} />}
          <Toasts />
          {corruptKey && <CorruptSaveNotice backupKey={corruptKey} onDismiss={() => setCorruptKey(null)} />}
        </div>
      </div>
      <LevelUpDialog />
    </div>
  );
}

/** Shown instead of the game when another tab holds the single-tab lock; the game is not started here. */
function LockedScreen() {
  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center gap-2 bg-mint p-6 text-center text-ink">
      <p className="text-xl font-extrabold">{t('boot.locked')}</p>
      <p className="text-sm font-semibold text-ink-soft">{t('boot.lockedHint')}</p>
    </div>
  );
}

/** Start-up notice that the stored save was unreadable, naming the IndexedDB key it was backed up to. */
function CorruptSaveNotice({ backupKey, onDismiss }: { backupKey: string; onDismiss: () => void }) {
  return (
    <div className="pointer-events-auto absolute inset-x-2 bottom-2 mx-auto flex max-w-xl flex-wrap items-center gap-3 rounded-board border-4 border-sun bg-sun-soft p-3 text-sm text-ink shadow-board">
      <p className="flex-1 font-semibold">{t('boot.corrupt', { key: backupKey })}</p>
      <Button onClick={onDismiss}>{t('boot.dismiss')}</Button>
    </div>
  );
}

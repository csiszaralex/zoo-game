import { useCallback, useEffect, useRef, useState } from 'react';
import { SAFARI_UNLOCK_LEVEL, type AreaId, type StockItem } from './data';
import { Scene, type ObjectClickTarget, type Placement, type PlacementVerdict } from './render/Scene';
import { keepsPath, pathLinePlan } from './render/pathLine';
import { endPhoto, startPhoto, usePhotoMode } from './render/photo';
import { canTurn, placeCommand, turnedPlacement } from './render/placement';
import type { TileXY } from './render/tiles';
import { boot, bootNewGame, type BootResult } from './boot';
import { defName, t } from './i18n/t';
import { objectsAt } from './render/highlight';
import { playCue, prepareSound, startSound } from './sound/player';
import { setSound, useSoundSettings } from './sound/settings';
import { cueOf } from './sound/sounds';
import { now, onParkReplaced, useGameStore } from './store/gameStore';
import { startOffline } from './offline';
import { clearLoginResult, loginResult, onSync, startSync } from './sync';
import { AccountOffer } from './ui/AccountOffer';
import { BuildMenu, DemolishBar, MoveBar, PlacementBar } from './ui/BuildMenu';
import { CentrePanel } from './ui/CentrePanel';
import { runCommand } from './ui/command';
import { FirstStepsCard } from './ui/FirstStepsCard';
import { GoalsCard } from './ui/GoalsCard';
import { GoalsPanel } from './ui/GoalsPanel';
import { TraitsPanel } from './ui/TraitsPanel';
import { HelpPanel } from './ui/HelpPanel';
import { ErrorScreen } from './ui/ErrorScreen';
import { AlbumPanel } from './ui/AlbumPanel';
import { AreaDialog } from './ui/AreaDialog';
import { AwayCard } from './ui/AwayCard';
import { BirthdayDialog } from './ui/BirthdayDialog';
import { forgetCelebrations } from './ui/celebration';
import { CelebrationDialog } from './ui/CelebrationDialog';
import { AnimalPanel } from './ui/AnimalPanel';
import { HabitatPanel } from './ui/HabitatPanel';
import { escapeStep, followState, panelAfterReplace, ringAfter, ringFollowState, type OpenPanel } from './ui/panels';
import { appShortcutOf, toolAfterKey } from './ui/shortcuts';
import { isFreeKey } from './render/keys';
import { dismissLevelUp } from './ui/levelUp';
import { LevelUpDialog } from './ui/LevelUpDialog';
import { LoadingScreen } from './ui/LoadingScreen';
import { ActionDock, Hud } from './ui/Hud';
import {
  NO_MODE,
  buildToolOf,
  chooseTool,
  clickCommand,
  clickHasEffect,
  demolishAt,
  isOnPicked,
  moveTarget,
  objectClickAction,
  placementOf,
  placesOnce,
  stepBack,
  type BuildTool,
  type Mode,
} from './ui/mode';
import { ParkChoice } from './ui/ParkChoice';
import { PhotoBar } from './ui/PhotoBar';
import { NewerSaveScreen, RecoveryScreen } from './ui/RecoveryScreen';
import { SafariPanel } from './ui/SafariPanel';
import { SaveFailedBar } from './ui/SaveFailedBar';
import { SettingsPanel } from './ui/SettingsPanel';
import { ShopPanel } from './ui/ShopPanel';
import { StockPanel } from './ui/StockPanel';
import { SweepBar, useSweepOffered } from './ui/SweepBar';
import { SWEEP_TOOLS, sweepStep, type SweepTool } from './ui/sweep';
import { Toasts, forgetSales, pushToast } from './ui/Toasts';
import { TouchNotice } from './ui/TouchNotice';
import { UpdateBar } from './ui/UpdateBar';
import { hasWebgl2 } from './ui/webgl';

declare global {
  interface Window {
    /** Dev builds only: the game store, for dispatching commands from the console. */
    __zoo?: typeof useGameStore;
  }
}

/** How often the game time advances while the page is open (births and pairings fall due). */
const TICK_MS = 5000;

/** A start that takes longer than this (ms) counts as failed: a browser may leave a storage request unanswered. */
const BOOT_TIMEOUT_MS = 20_000;

export function App() {
  const [booted, setBooted] = useState<BootResult | null>(null);
  const [bootError, setBootError] = useState<{ error: unknown } | null>(null);
  const [drawable] = useState(hasWebgl2);
  // Whether the scene has drawn its first frame (the loading screen waits for it).
  const [firstFrame, setFirstFrame] = useState(false);
  const onFirstFrame = useCallback(() => {
    setFirstFrame(true);
    prepareSound();
  }, []);
  const [mode, setMode] = useState<Mode>(NO_MODE);
  const placement = placementOf(mode);
  const [panel, setPanel] = useState<OpenPanel>(null);
  // The habitat whose care ring menu is open on the map (CareBubbles), or null.
  const [ring, setRing] = useState<number | null>(null);
  // The area whose buying dialog is open (a click on its sign), or null.
  const [askedArea, setAskedArea] = useState<AreaId | null>(null);
  const closeArea = useCallback(() => setAskedArea(null), []);
  // The panel the ring last saw, so a panel opening closes the ring (adjusted during render, below).
  const [ringPanel, setRingPanel] = useState<OpenPanel>(null);
  // What the second click of a path line would lay (Scene); shown in the placement bar.
  const [pathPreview, setPathPreview] = useState<{ cost: number; blocked: number } | null>(null);
  // What a click on the hovered tile would do in placement or move mode (Scene); the mode bar says why a tile is red.
  const [verdict, setVerdict] = useState<PlacementVerdict | null>(null);
  // The game ticks re-run the dry run with the same answer; keep the old object then, so App does not re-render.
  const onPlacementVerdict = useCallback(
    (v: PlacementVerdict | null) => setVerdict((prev) => (JSON.stringify(prev) === JSON.stringify(v) ? prev : v)),
    [],
  );

  useEffect(() => {
    if (!drawable) return;
    let active = true;
    const timer = setTimeout(() => setBootError({ error: new Error('Starting the game timed out') }), BOOT_TIMEOUT_MS);
    boot()
      .then((r) => {
        if (!active) return;
        setBooted(r);
        // A start that was only slow takes the error screen away again.
        setBootError(null);
      })
      .catch((error: unknown) => {
        console.error('Starting the game failed', error);
        if (active) setBootError({ error });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [drawable]);

  // Time passes on start (the subscribers are listening by now) and every TICK_MS; every command lets it pass too
  // (gameStore dispatch). A hidden page stands still and catches up when the player looks at it again, so nothing is
  // announced to nobody, and a long absence is noticed (gameStore's `away`).
  useEffect(() => {
    if (booted?.kind !== 'ready') return;
    const tick = () => {
      if (!document.hidden) useGameStore.getState().tick();
    };
    tick();
    const timer = setInterval(tick, TICK_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [booted]);

  // The park of a signed-in player goes to the server and comes from there (src/sync).
  useEffect(() => {
    if (booted?.kind !== 'ready') return;
    const login = loginResult();
    if (login) {
      pushToast(t(`account.login.${login}`), login === 'failed' ? 'error' : 'info');
      clearLoginResult();
    }
    const unsubscribe = onSync((what) => {
      pushToast(t(`account.${what}`), what === 'taken' ? 'info' : 'error');
    });
    const stop = startSync();
    return () => {
      stop();
      unsubscribe();
    };
  }, [booted]);

  useEffect(() => (booted?.kind === 'ready' ? startOffline() : undefined), [booted]);

  useEffect(() => {
    const stop = startSound();
    const unsubscribe = useGameStore.getState().subscribeEvents((e) => {
      const speciesIn = (id: number) => {
        const h = useGameStore.getState().state.objects.find((o) => o.id === id);
        return (h?.kind === 'habitat' && h.animals[0]?.speciesId) || null;
      };
      const cue = cueOf(e, speciesIn);
      if (cue) playCue(cue);
    });
    return () => {
      unsubscribe();
      stop();
    };
  }, []);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.__zoo = useGameStore;
    return () => {
      delete window.__zoo;
    };
  }, []);

  // Another park in place of this one (an import, a new game, one from the server): nothing on screen may point into the old one.
  useEffect(
    () =>
      onParkReplaced(() => {
        setMode(NO_MODE);
        setRing(null);
        setAskedArea(null);
        setPanel(panelAfterReplace);
        forgetSales();
        dismissLevelUp();
        forgetCelebrations();
      }),
    [],
  );

  // The ring menu closes with its habitat (ringFollowState), as a panel does (followState).
  useEffect(
    () =>
      useGameStore.subscribe(({ state }) => {
        setPanel((p) => followState(p, state));
        setRing((r) => ringFollowState(r, state));
      }),
    [],
  );

  // Build mode (buildToolOf) is on while the build menu is open or a map mode runs.
  const tool = buildToolOf(mode, panel?.kind === 'build');
  // The ring menu closes when a panel opens and when build mode comes on (ringAfter). Adjusting state during render, as
  // React recommends for state that follows other state.
  if (ringPanel !== panel) setRingPanel(panel);
  const ringNext = ringAfter(ring, ringPanel, panel, tool !== null);
  if (ringNext !== ring) setRing(ringNext);
  // The care bubbles show in the default mode only, as objects take clicks only there.
  const photo = usePhotoMode((s) => s.on);
  const showBubbles = tool === null && mode.kind === 'none' && !photo;
  // One step back in build mode (stepBack): a path line's anchor first, then from placing to the build menu; demolish
  // and move leave build mode.
  const back = useCallback((m: Mode) => {
    const r = stepBack(m);
    setMode(r.mode);
    // A golden statue is placed from its page in the animal book, a birthday cake from the book's first page, everything else from the build menu.
    const placed = m.kind === 'place' ? m.placement : null;
    if (r.menu) setPanel(placed?.kind === 'trophy' ? { kind: 'album', speciesId: placed.defId } : placed?.kind === 'birthday' ? { kind: 'album' } : { kind: 'build' });
  }, []);
  // A click on bare ground (or on nothing) closes the open panel, but not the build menu: build mode stays on until
  // it is switched off.
  const closeUnlessBuilding = useCallback(() => setPanel((p) => (p?.kind === 'build' ? p : null)), []);

  // Photo mode starts from the bare map: any mode, panel and ring menu ends.
  const onPhoto = useCallback(() => {
    setMode(NO_MODE);
    setPanel(null);
    setRing(null);
    startPhoto();
  }, []);

  // Escape leaves photo mode, else it takes one step (escapeStep): it closes the care ring menu first, else it steps back in a map mode (back),
  // else it closes the open panel, the build menu too (which leaves build mode). An Escape already taken (the HUD level
  // details box closing, LevelBadge) does none of these.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (photo) {
        endPhoto();
        return;
      }
      const step = escapeStep(ring, mode);
      if (step === 'ring') setRing(null);
      else if (step === 'mode') back(mode);
      else setPanel(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ring, mode, back, photo]);

  // What the sweep in progress already did, and the stock items it said are short: each once per drag or click.
  const swept = useRef({ done: new Set<ObjectClickTarget>(), short: new Set<StockItem>() });
  const onSweepStart = useCallback(() => {
    swept.current = { done: new Set(), short: new Set() };
  }, []);
  const onSweep = useCallback(
    (targets: readonly ObjectClickTarget[]) => {
      if (mode.kind !== 'sweep') return;
      const { done, short } = swept.current;
      for (const target of targets) {
        if (done.has(target)) continue;
        const next = sweepStep(useGameStore.getState().state, mode.tool, target, now());
        if (!next) continue;
        done.add(target);
        if ('cmd' in next) runCommand(next.cmd);
        else if (!short.has(next.short)) {
          short.add(next.short);
          pushToast(t('sweep.short', { item: defName('stock', next.short) }), 'error');
        }
      }
    },
    [mode],
  );
  // A habitat, shop, storage or breeding centre placement ends after one success (placesOnce) and returns to the build
  // menu; decorations and paths stay on, so several can be placed in a row. A successful move drops the picked object
  // and move mode waits for the next one, as does a tap on the picked object itself. Scene never calls this while
  // placing a path: paths are painted through onTilePaint.
  const onTileClick = useCallback(
    (x: number, y: number) => {
      setRing(null);
      if (mode.kind === 'demolish') {
        const cmd = demolishAt(useGameStore.getState().state, { x, y });
        if (cmd) runCommand(cmd);
        return;
      }
      if (mode.kind === 'sweep') {
        onSweep(objectsAt(useGameStore.getState().state, { x, y }));
        return;
      }
      const picked = mode.kind === 'move' ? mode.placement : null;
      if (!placement) closeUnlessBuilding();
      else if (picked && isOnPicked(picked, useGameStore.getState().state, x, y)) {
        setMode({ kind: 'move', placement: null });
      } else if (runCommand(placeCommand(placement, x, y))) {
        if (mode.kind === 'move') setMode({ kind: 'move', placement: null });
        else if (placesOnce(placement)) back({ kind: 'place', placement });
      }
    },
    [placement, mode, closeUnlessBuilding, back, onSweep],
  );
  // Path painting skips tiles whose path stays (keepsPath: the same type or a dearer one): dragging along it is not an error.
  const pathType = placement?.kind === 'path' ? placement.defId : null;
  const onTilePaint = useCallback(
    (x: number, y: number) => {
      if (pathType && !keepsPath(useGameStore.getState().state, { x, y }, pathType)) {
        runCommand({ type: 'place', kind: 'path', defId: pathType, x, y });
      }
    },
    [pathType],
  );
  // A click in path placement: the first one marks where the line starts, every next one lays the line from there
  // (pathLinePlan: free over existing path, skipping tiles something stands on) and starts the next line at its own tile.
  const onPathClick = useCallback(
    (tile: TileXY) => {
      if (mode.kind !== 'place') return;
      if (mode.anchor && pathType) {
        for (const t of pathLinePlan(useGameStore.getState().state, mode.anchor, tile, pathType).tiles) onTilePaint(t.x, t.y);
      }
      // Not `mode`: a tile laid just now may have ended the path laying (the first steps' path, below).
      setMode((m) => (m.kind === 'place' ? { ...m, anchor: tile } : m));
    },
    [mode, pathType, onTilePaint],
  );
  // The step after the path asks for a click on the habitat, which path laying would take for another tile.
  useEffect(
    () =>
      useGameStore.getState().subscribeEvents((e) => {
        if (e.type === 'firstStep' && e.step === 'path') setMode((m) => (m.kind === 'place' && m.placement.kind === 'path' ? NO_MODE : m));
      }),
    [],
  );
  const onPathDrag = useCallback(() => setMode((m) => (m.kind === 'place' && m.anchor ? { ...m, anchor: null } : m)), []);
  // Demolish mode never gets here (the objects let clicks through to the ground, onTileClick); move mode picks the
  // clicked object (not the main building or a path). Otherwise objectClickAction decides: collect, open a panel, clean a littered path, empty a bin, or close
  // the panel (any other path or decoration, like the bare ground).
  const onObjectClick = useCallback(
    (target: ObjectClickTarget) => {
      setRing(null);
      if (mode.kind === 'move') {
        const picked = moveTarget(target, useGameStore.getState().state);
        if (picked) setMode({ kind: 'move', placement: picked });
        return;
      }
      if (mode.kind === 'sweep') {
        onSweep([target]);
        return;
      }
      const { state } = useGameStore.getState();
      const at = now();
      const action = objectClickAction(target, state, at);
      const cmd = clickCommand(target, state, at);
      if (cmd) runCommand(cmd);
      else if (action.type === 'open') setPanel(action.panel);
      else closeUnlessBuilding();
    },
    [mode, closeUnlessBuilding, onSweep],
  );

  // Whether a click on an object does something now, so the scene shows a hand over it.
  const hasClickEffect = useCallback((target: ObjectClickTarget) => clickHasEffect(mode, target, useGameStore.getState().state), [mode]);
  const closePanel = useCallback(() => setPanel(null), []);
  // A click on the forest or anything else that takes no clicks closes the ring menu, and the panel like bare ground;
  // in a map mode the panel is already closed and the mode stays.
  const onMissClick = useCallback(() => {
    setRing(null);
    if (mode.kind === 'none') closeUnlessBuilding();
  }, [mode, closeUnlessBuilding]);
  const pick = useCallback((p: Placement) => {
    setPanel(null);
    setMode({ kind: 'place', placement: p });
  }, []);
  // The build mode button switches build mode on (the build menu) or off (any map mode and panel closed).
  const onBuildMode = useCallback(() => {
    setMode(NO_MODE);
    setPanel(tool ? null : { kind: 'build' });
  }, [tool]);
  const onTool = useCallback((t: BuildTool) => {
    const r = chooseTool(t);
    setMode(r.mode);
    setPanel(r.menu ? { kind: 'build' } : null);
  }, []);
  // Picking a sweep tool closes the panel and the ring menu; picking the active one again puts it away.
  const onSweepTool = useCallback((s: SweepTool) => {
    setRing(null);
    setPanel(null);
    setMode((m) => (m.kind === 'sweep' && m.tool === s ? NO_MODE : { kind: 'sweep', tool: s }));
  }, []);
  // Turning what is being placed; a picked object turns at once where it stands, so it needs no second click.
  const onTurn = useCallback(() => {
    if (!placement || !canTurn(placement)) return;
    if (mode.kind === 'place') setMode({ ...mode, placement: turnedPlacement(placement) });
    else if (mode.kind === 'move' && mode.placement) {
      const id = mode.placement.moveId;
      if (runCommand({ type: 'turn', id })) setMode({ kind: 'move', placement: moveTarget(id, useGameStore.getState().state) });
    }
  }, [mode, placement]);
  const sweepOffered = useSweepOffered();
  const onSafari = useCallback(() => setPanel((p) => (p?.kind === 'safari' ? null : { kind: 'safari' })), []);
  // Where the card of a returning player leads: out of any map mode, to a panel.
  const openFromCard = (p: OpenPanel) => {
    setRing(null);
    setMode(NO_MODE);
    setPanel(p);
  };
  // Keyboard shortcuts (src/ui/shortcuts.ts): a tool's letter switches to it or, when active, leaves build mode, as the
  // buttons do; K opens the stock panel like a HUD stock pill, or closes it, F the animal book, S the safari, H the help; M mutes; R turns what is being placed or moved; P starts and ends photo mode, where the others do nothing. Outside build mode the digits pick the sweep
  // tools; the build menu takes its tab digits itself.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isFreeKey(e)) return;
      const shortcut = appShortcutOf(e);
      if (shortcut?.type === 'photo') {
        if (photo) endPhoto();
        else onPhoto();
      } else if (photo) {
        // Nothing else may cover the view.
      } else if (shortcut?.type === 'tool') {
        const next = toolAfterKey(tool, shortcut.tool);
        if (next) onTool(next);
        else onBuildMode();
      } else if (shortcut?.type === 'stock') {
        setPanel((p) => (p?.kind === 'stock' ? null : { kind: 'stock' }));
      } else if (shortcut?.type === 'album') {
        setPanel((p) => (p?.kind === 'album' ? null : { kind: 'album' }));
      } else if (shortcut?.type === 'safari') {
        if (useGameStore.getState().state.level >= SAFARI_UNLOCK_LEVEL) onSafari();
      } else if (shortcut?.type === 'help') {
        setPanel((p) => (p?.kind === 'help' ? null : { kind: 'help' }));
      } else if (shortcut?.type === 'mute') {
        const muted = !useSoundSettings.getState().muted;
        setSound({ muted });
        pushToast(t(muted ? 'sound.nowMuted' : 'sound.nowOn'));
      } else if (shortcut?.type === 'turn') {
        onTurn();
      } else if (shortcut?.type === 'tab' && tool === null && sweepOffered) {
        const picked = SWEEP_TOOLS[shortcut.index];
        if (picked) onSweepTool(picked);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tool, onTool, onBuildMode, onTurn, onSweepTool, sweepOffered, photo, onPhoto, onSafari]);
  // The mode bar's Done: placing returns to the build menu, demolish and move leave build mode.
  const exitMode = useCallback(() => back(mode.kind === 'place' ? { ...mode, anchor: null } : mode), [mode, back]);
  const cancelMode = useCallback(() => back(mode), [mode, back]);

  if (!drawable) {
    return <ErrorScreen error={new Error('WebGL 2 is not available')} title={t('crash.noWebglTitle')} text={t('crash.noWebgl')} />;
  }
  if (bootError) return <ErrorScreen error={bootError.error} title={t('crash.title')} text={t('crash.text')} />;
  if (booted?.kind === 'locked') return <LockedScreen />;
  if (booted?.kind === 'corrupt') return <RecoveryScreen raw={booted.raw} onNewGame={() => bootNewGame().then(setBooted)} />;
  if (booted?.kind === 'newer') return <NewerSaveScreen raw={booted.raw} />;
  const loadingScreen = <LoadingScreen booted={booted !== null} firstFrame={firstFrame} />;
  const page = 'relative h-screen w-screen overflow-hidden select-none';
  // The loading screen has the same place in both, so it goes on when the save arrives instead of starting over.
  if (!booted) return <div className={page}>{loadingScreen}</div>;
  return (
    <div className={page}>
      {loadingScreen}
      <Scene
        onTileClick={onTileClick}
        onTilePaint={onTilePaint}
        onObjectClick={onObjectClick}
        placement={placement}
        onCancel={cancelMode}
        onPathPreview={setPathPreview}
        onPlacementVerdict={onPlacementVerdict}
        pathAnchor={mode.kind === 'place' ? (mode.anchor ?? null) : null}
        onPathClick={onPathClick}
        onPathDrag={onPathDrag}
        demolishing={mode.kind === 'demolish'}
        sweepTool={mode.kind === 'sweep' ? mode.tool : null}
        onSweepStart={onSweepStart}
        onSweep={onSweep}
        onMissClick={onMissClick}
        hasClickEffect={hasClickEffect}
        showBubbles={showBubbles}
        ringHabitatId={ring}
        onBubbleClick={setRing}
        showAreas={tool !== null && !photo}
        askedArea={askedArea}
        onAreaPick={setAskedArea}
        onFirstFrame={onFirstFrame}
      />
      {/* The HUD sits in the flow, so when it wraps on a narrow screen the area under it (panels, dock, toasts) shrinks with it. */}
      {/* Hidden in photo mode, not taken away: the toasts and the count-ups go on listening. */}
      <div className={`pointer-events-none absolute inset-0 flex-col ${photo ? 'hidden' : 'flex'}`}>
        <Hud
          onStockItem={(item) => setPanel({ kind: 'stock', focus: item })}
          onAlbum={() => setPanel((p) => (p?.kind === 'album' ? null : { kind: 'album' }))}
          onSafari={onSafari}
          onPhoto={onPhoto}
          onSettings={() => setPanel({ kind: 'settings' })}
          tool={tool}
          onTool={onTool}
        />
        <SaveFailedBar />
        <UpdateBar busy={panel !== null || mode.kind !== 'none'} />
        <div className="relative min-h-0 flex-1">
          <ActionDock building={tool !== null} onBuildMode={onBuildMode} />
          <FirstStepsCard />
          {/* The ring menu may need the card's place (ringCentre leaves room for the first steps card only). */}
          {ring === null && <GoalsCard onOpen={() => setPanel({ kind: 'goals' })} onTraits={() => setPanel({ kind: 'traits' })} />}
          {tool === null && ring === null && <SweepBar tool={mode.kind === 'sweep' ? mode.tool : null} onTool={onSweepTool} />}
          {panel?.kind === 'goals' && <GoalsPanel onTraits={() => setPanel({ kind: 'traits' })} onClose={closePanel} />}
          {panel?.kind === 'traits' && <TraitsPanel onClose={closePanel} />}
          {panel?.kind === 'album' && <AlbumPanel speciesId={panel.speciesId} onOpen={(speciesId) => setPanel({ kind: 'album', speciesId })} onPlace={pick} onClose={closePanel} />}
          {panel?.kind === 'safari' && <SafariPanel onClose={closePanel} />}
          {panel?.kind === 'build' && <BuildMenu onPick={pick} onClose={closePanel} />}
          {panel?.kind === 'stock' && <StockPanel focus={panel.focus} onClose={closePanel} />}
          {panel?.kind === 'settings' && <SettingsPanel onHelp={() => setPanel({ kind: 'help' })} onClose={closePanel} />}
          {panel?.kind === 'help' && <HelpPanel onClose={closePanel} />}
          {panel?.kind === 'habitat' && (
            <HabitatPanel
              key={panel.id}
              habitatId={panel.id}
              onOpenAnimal={(animalId) => setPanel({ kind: 'animal', habitatId: panel.id, animalId })}
              onClose={closePanel}
            />
          )}
          {panel?.kind === 'shop' && <ShopPanel key={panel.id} shopId={panel.id} onClose={closePanel} />}
          {panel?.kind === 'centre' && <CentrePanel key={panel.id} centreId={panel.id} onOpenAnimal={(habitatId, animalId) => setPanel({ kind: 'animal', habitatId, animalId, centreId: panel.id })} onClose={closePanel} />}
          {panel?.kind === 'animal' && (
            <AnimalPanel
              key={panel.animalId}
              habitatId={panel.habitatId}
              animalId={panel.animalId}
              onOpenAnimal={(habitatId, animalId) => setPanel({ kind: 'animal', habitatId, animalId })}
              onOpenAlbum={(speciesId) => setPanel({ kind: 'album', speciesId })}
              onBack={() => setPanel(panel.centreId === undefined ? { kind: 'habitat', id: panel.habitatId } : { kind: 'centre', id: panel.centreId })}
              backTo={panel.centreId === undefined ? 'habitat' : 'centre'}
              onClose={closePanel}
            />
          )}
          {mode.kind === 'place' && <PlacementBar placement={mode.placement} preview={pathPreview} verdict={verdict} onTurn={onTurn} onExit={exitMode} />}
          {mode.kind === 'move' && <MoveBar picked={mode.placement} verdict={verdict} onTurn={onTurn} onExit={exitMode} />}
          {mode.kind === 'demolish' && <DemolishBar onExit={exitMode} />}
          <Toasts />
        </div>
      </div>
      <AwayCard
        onOpenAnimal={(habitatId, animalId) => openFromCard({ kind: 'animal', habitatId, animalId })}
        onCare={(care) => {
          openFromCard(null);
          setMode({ kind: 'sweep', tool: care });
        }}
        onStock={() => openFromCard({ kind: 'stock' })}
      />
      {photo && <PhotoBar />}
      {askedArea && <AreaDialog area={askedArea} onClose={closeArea} />}
      <AccountOffer />
      <CelebrationDialog onOpenAnimal={(habitatId, animalId) => openFromCard({ kind: 'animal', habitatId, animalId })} />
      <BirthdayDialog onPlace={pick} />
      <LevelUpDialog />
      <TouchNotice />
      <ParkChoice />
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

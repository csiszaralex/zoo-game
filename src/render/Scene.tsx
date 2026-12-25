import { Stats } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CareBubbles } from './CareBubbles';
import { FirstStepMarker } from './FirstStepMarker';
import { FOG_FAR, FOG_NEAR, installSquareFog } from './fog';
import { Ground } from './Ground';
import { IsoCamera } from './IsoCamera';
import { ObjectHighlight } from './ObjectHighlight';
import { PALETTE } from './palette';
import { PlacedObjects, type ObjectClickTarget } from './PlacedObjects';
import { placementVerdict, type Placement, type PlacementVerdict } from './placement';
import { PathLineGhost, PlacementGhost } from './PlacementGhost';
import { objectAt, objectsAt, setHighlight } from './highlight';
import { hoveredTargets } from './hoverCursor';
import { guestAt } from './guestAt';
import { guestsNow } from './visitorChat';
import { VisitorBubbles } from './VisitorBubbles';
import { pathLinePlan } from './pathLine';
import { now, useGameStore } from '../store/gameStore';
import type { SweepTool } from '../ui/sweep';
import { strokeStep, type PaintInput, type Stroke } from './paintStroke';
import { isCancelClick, isMissClick } from './pointer';
import { Scenery } from './Scenery';
import { BinFillLabel } from './Trash';
import { GRID_HALF, type TileXY } from './tiles';

export type { ObjectClickTarget } from './PlacedObjects';
export type { Placement, PlacementVerdict } from './placement';

interface SceneProps {
  /** Not called while placing a path: path placement paints on drag (onTilePaint) instead. */
  onTileClick: (x: number, y: number) => void;
  /** Path placement mode: each tile a left drag (or a single finger) paints, the first one included (see strokeStep). */
  onTilePaint: (x: number, y: number) => void;
  /** 'main' for the main building, otherwise the PlacedObject id. Not called in placement mode. */
  onObjectClick: (target: ObjectClickTarget) => void;
  /** Non-null puts the scene in placement mode: a ghost follows the hovered tile and objects ignore clicks. */
  placement: Placement | null;
  /** A right click on the map that did not drag the camera (isCancelClick): steps back in build mode (stepBack). */
  onCancel: () => void;
  /** Path placement: what a second click would lay now (pathLinePlan), or null without a first click or hover. */
  onPathPreview: (preview: { cost: number; blocked: number } | null) => void;
  /** Placement (and move) mode: what a click on the hovered tile would do (placementVerdict), or null without a hover. */
  onPlacementVerdict: (verdict: PlacementVerdict | null) => void;
  /** Path placement: the first end of the line being laid (set by the last click), or null. */
  pathAnchor: TileXY | null;
  /** Path placement: a click (not a drag) on a tile; App lays the line from the anchor and moves the anchor there. */
  onPathClick: (tile: TileXY) => void;
  /** Path placement: a drag painted tiles; App drops the anchor, so no stale line preview stays behind. */
  onPathDrag: () => void;
  /** Demolish mode: the object under the pointer is highlighted red (what a click would sell). */
  demolishing: boolean;
  /**
   * The sweep tool picked (src/ui/sweep.ts), or null. With one, a left drag hands what it passes to onSweep, clicks go to
   * onTileClick and onObjectClick as usual, and the right button pans the camera.
   */
  sweepTool: SweepTool | null;
  /** A press on the map with a sweep tool: a new drag or click begins. */
  onSweepStart: () => void;
  /** What a drag with a sweep tool passes, again and again while the pointer is over it. */
  onSweep: (targets: readonly ObjectClickTarget[]) => void;
  /** A left click (not a drag) that hit nothing clickable, e.g. the forest around the grid (isMissClick). */
  onMissClick: () => void;
  /** Whether a click on an object does something now (clickHasEffect): the pointer shows a hand over it. */
  hasClickEffect: (target: ObjectClickTarget) => boolean;
  /** Whether the care bubbles over habitats that need care show and take clicks (the default mode only). */
  showBubbles: boolean;
  /** The habitat whose care ring menu is open around its centre, or null. */
  ringHabitatId: number | null;
  /** A click on a habitat's care bubble; it never reaches the map under it (CareBubbles). */
  onBubbleClick: (habitatId: number) => void;
  /** Called once, after the scene has drawn its first frame (the loading screen waits for it). */
  onFirstFrame: () => void;
}

/**
 * Half-size of the directional light's shadow camera: the grid plus a 4-tile margin, so a tall building at the grid's
 * edge (the water tower, about 3 tiles high) still casts its whole shadow onto the land and the forest outside.
 */
const SHADOW_EXTENT = GRID_HALF + 4;

const ignoreTileClick = () => {};

installSquareFog();

/**
 * Behind the scene: a CSS color on the Canvas wrapper, seen through the WebGL canvas, which R3F creates with an alpha
 * channel and which clears to transparent without a scene background. The forest (Scenery) fills every view the camera
 * allows on a canvas from 4:3 to 21:9 (viewReach.test.ts), so the camera never looks past it there and no sky is
 * drawn; a canvas wider than 21:9 could see past the forest's edge onto this, so it is the forest floor's color. The
 * zoom limits follow the canvas size (IsoCamera), so resizing the window keeps the guarantee. Portrait and squarer
 * aspects below 4:3 are NOT covered yet: there the view can reach bare ground and this flat color (to be handled in the
 * tablet round).
 */
const BACKDROP = PALETTE.forestFloor;

/** `?debug` in the URL shows the fps meter (drei Stats); nothing debug-related renders without it. */
const DEBUG = new URLSearchParams(window.location.search).has('debug');
/**
 * stats.js pins its panel top-left with an inline style (position:fixed;top:0;left:0), which would cover
 * the HUD stock pills. Important utilities override the inline top/left: bottom-left, clear of the HUD and the
 * right-side panels.
 */
const STATS_CLASS = 'top-auto! bottom-2! left-2!';

/**
 * Full-size canvas with the isometric zoo: ground grid, placed objects, main building, the scenery and forest around
 * them under a light fog, the placement ghost and the highlight of the object the UI points at.
 */
export function Scene({
  onTileClick,
  onTilePaint,
  onObjectClick,
  placement,
  onCancel,
  onPathPreview,
  onPlacementVerdict,
  pathAnchor,
  onPathClick,
  onPathDrag,
  demolishing,
  sweepTool,
  onSweepStart,
  onSweep,
  onMissClick,
  hasClickEffect,
  showBubbles,
  ringHabitatId,
  onBubbleClick,
  onFirstFrame,
}: SceneProps) {
  // Where the right button went down, to tell a right click from a camera drag (isCancelClick).
  const rightDown = useRef<{ x: number; y: number } | null>(null);
  // Where the left button went down, to tell a missed click from a camera drag (isMissClick).
  const leftDown = useRef<{ x: number; y: number } | null>(null);
  const [hover, setHover] = useState<TileXY | null>(null);
  // Bail out of re-rendering when the hovered tile did not change (pointermove fires every pixel).
  const onTileHover = useCallback((t: TileXY | null) => {
    setHover((prev) => (prev?.x === t?.x && prev?.y === t?.y ? prev : t));
  }, []);

  // Whether the click in progress did something to an object: then it is not for the visitor in front of it (VisitorBubbles).
  const clickTaken = useRef(false);
  const onObject = useCallback(
    (target: ObjectClickTarget) => {
      if (hasClickEffect(target)) clickTaken.current = true;
      onObjectClick(target);
    },
    [hasClickEffect, onObjectClick],
  );

  // The path type being laid, or null outside path placement.
  const pathType = placement?.kind === 'path' ? placement.defId : null;
  const paintMode = pathType !== null;
  const sweeping = sweepTool !== null;
  /** The left button and one finger belong to a drag over the tiles (strokeStep), not to the camera. */
  const dragMode = paintMode || sweeping;
  // The path-painting or sweeping drag in progress; strokeStep decides what each pointer event paints.
  const stroke = useRef<Stroke | null>(null);
  // What a sweep's press hit, swept once the press turns into a drag.
  const pressed = useRef<ObjectClickTarget[]>([]);
  const step = useCallback(
    (input: PaintInput) => {
      const r = strokeStep(stroke.current, input);
      stroke.current = r.stroke;
      if (sweeping) {
        // A press without a drag is a click, which the objects and the ground report themselves.
        if (input.type === 'move' && r.paint.length > 0) {
          const { state } = useGameStore.getState();
          onSweep(r.paint.flatMap((t) => objectsAt(state, t)));
        }
        return;
      }
      for (const t of r.paint) onTilePaint(t.x, t.y);
      if (r.paint.length > 0) onPathDrag();
      if (r.click) onPathClick(r.click);
    },
    [sweeping, onSweep, onTilePaint, onPathClick, onPathDrag],
  );
  const state = useGameStore((s) => s.state);
  const anchor = paintMode ? pathAnchor : null;
  // Demolish mode lights up what a click would sell; leaving the mode (or the pointer leaving it) clears the highlight.
  useEffect(() => {
    if (!demolishing) return;
    const target = hover ? objectAt(state, hover) : null;
    setHighlight(typeof target === 'number' ? target : null, 'demolish');
    return () => setHighlight(null);
  }, [demolishing, hover, state]);
  useEffect(() => {
    if (!anchor || !hover || !pathType) onPathPreview(null);
    else {
      const plan = pathLinePlan(state, anchor, hover, pathType);
      onPathPreview({ cost: plan.cost, blocked: plan.blocked.length });
    }
  }, [anchor, hover, state, pathType, onPathPreview]);
  // One dry run per hovered tile and state: it colours the ghost and tells the mode bar why a tile is red.
  const verdict = useMemo(() => (placement && hover ? placementVerdict(state, placement, hover, now()) : null), [placement, hover, state]);
  useEffect(() => onPlacementVerdict(verdict), [verdict, onPlacementVerdict]);
  // A stroke in progress is dropped only when path placement or sweeping starts or ends. Not when `step` changes: a drag that
  // drops the line anchor (onPathDrag) changes the mode and so `step`, and the drag must go on painting.
  useEffect(() => {
    stroke.current = null;
  }, [paintMode, sweeping]);
  useEffect(() => {
    if (!dragMode) return;
    // Release anywhere ends the stroke; a second pointer landing anywhere (pinch, two-finger pan) discards it.
    const onUp = (e: PointerEvent) => step({ type: 'up', pointerId: e.pointerId });
    const onPointerCancel = (e: PointerEvent) => step({ type: 'cancel', pointerId: e.pointerId });
    const onDown = (e: PointerEvent) =>
      step({ type: 'down', pointerId: e.pointerId, pointerType: e.pointerType, button: e.button, tile: null });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onPointerCancel);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [dragMode, step]);

  const onTilePointerDown = (tile: TileXY | null, e: PointerEvent) => {
    if (!dragMode) return;
    if (tile && paintMode) onTileHover(tile);
    step({ type: 'down', pointerId: e.pointerId, pointerType: e.pointerType, button: e.button, tile });
  };
  const onTilePointerMove = (tile: TileXY | null, e: PointerEvent) => {
    if (dragMode) step({ type: 'move', pointerId: e.pointerId, tile });
  };

  return (
    // The map has no browser context menu: in path placement the right button pans the camera, and a right click (not
    // a drag) steps back in build mode: drops a path line's anchor, or leaves the map mode (stepBack).
    <div
      className="h-full w-full"
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (e.button === 2) rightDown.current = { x: e.clientX, y: e.clientY };
        if (e.button === 0) leftDown.current = { x: e.clientX, y: e.clientY };
        if (e.button === 0 && sweeping) {
          pressed.current = hoveredTargets();
          onSweepStart();
        }
      }}
      onPointerMove={() => {
        // A sweep takes the model under the pointer too, not only the ground's tile: a tall building or animal hides
        // the tiles behind it. The scene's own handlers ran before this one, so hoveredTargets is up to date.
        if (!sweeping || !stroke.current || stroke.current.pending) return;
        onSweep([...pressed.current, ...hoveredTargets()]);
        pressed.current = [];
      }}
      onPointerUp={(e) => {
        const down = rightDown.current;
        if (e.button !== 2 || !down) return;
        rightDown.current = null;
        if (isCancelClick({ button: e.button, movedPx: Math.hypot(e.clientX - down.x, e.clientY - down.y) })) onCancel();
      }}
    >
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      style={{ background: BACKDROP }}
      onPointerMissed={(e) => {
        const down = leftDown.current;
        if (down && isMissClick({ button: e.button, movedPx: Math.hypot(e.clientX - down.x, e.clientY - down.y) })) onMissClick();
      }}
    >
      <fog attach="fog" args={[PALETTE.haze, FOG_NEAR, FOG_FAR]} />
      <FirstFrame onFirstFrame={onFirstFrame} />
      <IsoCamera paintMode={dragMode} />
      {/*
        Warm sky light from above (a bluish one turned the grid's green grey), bounce light from the green meadow
        below (the meadow around the grid, not the darker forest floor farther out).
      */}
      <hemisphereLight args={[PALETTE.skyLight, PALETTE.meadow, 0.9]} />
      <directionalLight
        position={[8, 14, 5]}
        intensity={1.6}
        color={PALETTE.sunlight}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-SHADOW_EXTENT}
        shadow-camera-right={SHADOW_EXTENT}
        shadow-camera-top={SHADOW_EXTENT}
        shadow-camera-bottom={-SHADOW_EXTENT}
        shadow-camera-near={0.5}
        shadow-camera-far={50}
        shadow-bias={-0.0005}
      />
      <Ground
        onTileClick={paintMode ? ignoreTileClick : onTileClick}
        onTileHover={onTileHover}
        onTilePointerDown={onTilePointerDown}
        onTilePointerMove={onTilePointerMove}
        withApron={sweeping}
      />
      <Scenery />
      {/* In demolish mode the ground takes the clicks too: a click sells what stands on the tile (demolishAt), the
          same thing the red highlight shows, not whatever model is nearest to the eye. */}
      <PlacedObjects onObjectClick={onObject} interactive={placement === null && !demolishing} />
      <HoverCursor hasClickEffect={hasClickEffect} visitors={showBubbles} />
      {placement === null && !demolishing && hover && <BinFillLabel state={state} tile={hover} />}
      {placement && hover && !(paintMode && anchor) && <PlacementGhost placement={placement} tile={hover} id={(placement.kind === 'path' ? undefined : placement.moveId) ?? state.nextId} ok={verdict?.ok ?? false} />}
      {pathType && anchor && <PathLineGhost anchor={anchor} tile={hover ?? anchor} type={pathType} />}
      <ObjectHighlight />
      {/* Also while laying a path: the first path starts at the arrow. */}
      {(showBubbles || pathType) && <FirstStepMarker />}
      <CareBubbles show={showBubbles} sweepCare={sweepTool === 'tidy' ? null : sweepTool} ringHabitatId={ringHabitatId} onBubbleClick={onBubbleClick} />
      <VisitorBubbles show={showBubbles} clickTaken={clickTaken} />
      {DEBUG && <Stats className={STATS_CLASS} />}
    </Canvas>
    </div>
  );
}

/**
 * A hand pointer over an object whose click does something (hasClickEffect), checked each frame against the object
 * under the pointer (hoveredTargets): a path gets trash or a bin fills up while the pointer rests on it. With `visitors` a
 * visitor under the pointer shows it too.
 */
function HoverCursor({ hasClickEffect, visitors }: { hasClickEffect: (target: ObjectClickTarget) => boolean; visitors: boolean }) {
  const get = useThree((s) => s.get);
  const shown = useRef(false);
  useFrame(({ gl, pointer, camera, size }) => {
    const at = [((pointer.x + 1) * size.width) / 2, ((1 - pointer.y) * size.height) / 2] as const;
    const hand = hoveredTargets().some(hasClickEffect) || (visitors && guestAt(guestsNow(), at, camera, size, camera.zoom) !== null);
    if (hand === shown.current) return;
    shown.current = hand;
    gl.domElement.style.cursor = hand ? 'pointer' : '';
  });
  useEffect(
    () => () => {
      get().gl.domElement.style.cursor = '';
    },
    [get],
  );
  return null;
}

/** Calls onFirstFrame once, on the scene's first drawn frame. */
function FirstFrame({ onFirstFrame }: { onFirstFrame: () => void }) {
  const called = useRef(false);
  useFrame(() => {
    if (called.current) return;
    called.current = true;
    onFirstFrame();
  });
  return null;
}

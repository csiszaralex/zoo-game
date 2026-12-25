import { Html } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useCallback, useState, type SyntheticEvent } from 'react';
import { Vector3, type Camera, type Object3D } from 'three';
import { CARE_MIN_EMPTINESS, CARE_TYPES, getSpecies, type CareType } from '../data';
import { footprint, habitatNeeds, type HabitatObj } from '../game';
import { t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { Button } from '../ui/Button';
import { CareButton } from '../ui/CareButton';
import { usePointed } from '../ui/firstSteps';
import { bubbleZoom, careBubbleOf, iconBubbles, type BubbleZoom } from '../ui/careBubble';
import { habitatName } from '../ui/habitatName';
import { Icon } from '../ui/Icon';
import { careIcon } from '../ui/icons';
import { useNow } from '../ui/useNow';
import { RING_SLOTS, bubbleCentre, ringCentre } from './ringMenu';
import { tilesCenter } from './tiles';
import { MAP_LABEL_Z_RANGE, fitZoom } from './view';

/**
 * Height of the care bubble (and the centre of its ring menu) over a habitat's centre, in world units, chosen by eye:
 * above the fence (FENCE_HEIGHT) and the largest animals (a model's `length` in MODELS follows the larger of its drawn
 * length and height, at most 1.5, the elephant's), with room to spare. A care's XP gain starts lower at the same centre
 * (FLAT_GAIN_HEIGHT + GAIN_CLEARANCE, gainAnchor), so the bubble does not cover where it appears. A drei Html label is
 * drawn over the canvas, so no model hides the bubble.
 */
export const CARE_BUBBLE_HEIGHT = 2;

/**
 * The bubble and the ring take their own pointer events: R3F listens on the element drei puts the labels in, so a
 * click on them would otherwise also reach the map under them (a tile or object click, or a missed click), and a press
 * would start a camera drag.
 */
const stop = (e: SyntheticEvent) => e.stopPropagation();
const ISOLATE = { onPointerDown: stop, onPointerUp: stop, onClick: stop } as const;

interface CareBubblesProps {
  /** Whether the bubbles show (the default mode only: Scene's showBubbles). */
  show: boolean;
  /** The habitat whose ring menu is open, or null. */
  ringHabitatId: number | null;
  onBubbleClick: (habitatId: number) => void;
  /** The care of the picked sweep tool, or null: every habitat it can be done in shows its icon, which takes no clicks. */
  sweepCare: CareType | null;
}

const projected = new Vector3();
/** The browser's rem in pixels: the interface over the map is sized in rem. Read per render, not per frame and label. */
const readRemPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize);
type Size = { width: number; height: number };
/** Where drei puts an Html label by default: its anchor's place on the screen, in pixels. */
function onScreen(el: Object3D, camera: Camera, size: Size): [number, number] {
  projected.setFromMatrixPosition(el.matrixWorld).project(camera);
  return [((projected.x + 1) * size.width) / 2, ((1 - projected.y) * size.height) / 2];
}

const centreOf = (h: HabitatObj): [number, number, number] => {
  const [x, , z] = tilesCenter(footprint(h));
  return [x, CARE_BUBBLE_HEIGHT, z];
};

/** How close the camera is (bubbleZoom); renders only when it changes, not on every zoom step. */
function useBubbleZoom(): BubbleZoom {
  const [zoom, setZoom] = useState<BubbleZoom>('middle');
  useFrame(({ camera, size }) => setZoom(bubbleZoom(camera.zoom / fitZoom(size.width, size.height))));
  return zoom;
}

/**
 * Over every habitat that needs care (careBubbleOf) a bubble with the icon of its lowest meter, or only a dot while more
 * urgent ones have theirs and the view is not close (iconBubbles); both open the ring menu when clicked. Around the habitat
 * whose bubble was clicked the ring menu of its four cares. The ring stays open after a care, even once the bubble is
 * gone, until App closes it. While it is open the other bubbles are away, and the ring with its own bubble stays on the
 * free part of the screen (ringCentre).
 */
export function CareBubbles({ show, ringHabitatId, onBubbleClick, sweepCare }: CareBubblesProps) {
  const state = useGameStore((s) => s.state);
  const at = useNow();
  const pointed = usePointed('bubble');
  const zoom = useBubbleZoom();
  const card = state.firstSteps !== null;
  const remPx = readRemPx();
  const bubbleInView = useCallback(
    (el: Object3D, camera: Camera, size: Size) => bubbleCentre(onScreen(el, camera, size), remPx),
    [remPx],
  );
  const ringInView = useCallback(
    (el: Object3D, camera: Camera, size: Size) => ringCentre(onScreen(el, camera, size), size, remPx, card),
    [remPx, card],
  );
  // drei Html mounts into events.connected, falling back to the canvas's parent; R3F connects the events only after
  // the Canvas's first render (onCreated). Measured on a production build: without this guard a bubble due at page
  // load stayed blank, with it the bubble shows. The presumed cause (not traced in React): a label mounted before
  // that moves to the new target, and the old root's deferred unmount empties the new one. Known limit: under the dev
  // server's StrictMode a bubble due at page load is still blank. Render nothing until connected.
  const connected = useThree((s) => s.events.connected);
  if (!connected) return null;
  const habitats = state.objects.filter((o): o is HabitatObj => o.kind === 'habitat');
  const ringHabitat = ringHabitatId === null ? undefined : habitats.find((h) => h.id === ringHabitatId);
  const ringSpecies = ringHabitat?.animals[0] ? getSpecies(ringHabitat.animals[0].speciesId) : null;
  const bubbles = habitats.flatMap((h) => {
    const bubble = careBubbleOf(h, at);
    return bubble ? [{ h, id: h.id, ...bubble }] : [];
  });
  const icons = iconBubbles(bubbles, zoom);
  return (
    <>
      {sweepCare &&
        habitats
          .filter((h) => habitatNeeds(h, at)[sweepCare] >= CARE_MIN_EMPTINESS)
          .map((h) => (
            <Html
              key={`sweep-${h.id}`}
              position={centreOf(h)}
              center
              className="pointer-events-none"
              zIndexRange={MAP_LABEL_Z_RANGE}
              calculatePosition={bubbleInView}
            >
              <span className="grid size-11 place-items-center rounded-full bg-board/90 shadow-board ring-1 ring-edge" data-sweep={h.id}>
                <Icon name={careIcon(sweepCare)} className="size-8" />
              </span>
            </Html>
          ))}
      {show &&
        bubbles.map(({ h, ...bubble }) => {
          const hasRing = h.id === ringHabitat?.id;
          if (ringHabitat && !hasRing) return null;
          const vars = { habitat: habitatName(h), care: t(`care.${bubble.care}`) };
          const label = t(bubble.bonus ? 'careBubble.labelBonus' : 'careBubble.label', vars);
          if (!hasRing && !icons.has(h.id)) {
            return (
              <Html key={h.id} position={centreOf(h)} center zIndexRange={MAP_LABEL_Z_RANGE} calculatePosition={bubbleInView}>
                <span className="block" {...ISOLATE}>
                  <Button shape="dot" className="cursor-pointer" label={label} onClick={() => onBubbleClick(h.id)}>
                    {null}
                  </Button>
                </span>
              </Html>
            );
          }
          return (
            <Html key={h.id} position={centreOf(h)} center zIndexRange={MAP_LABEL_Z_RANGE} calculatePosition={ringHabitat ? ringInView : bubbleInView}>
              <span className={`relative block ${zoom === 'far' && !hasRing ? 'scale-75' : ''}`} {...ISOLATE}>
                <Button
                  shape="badge"
                  pointed={pointed && !hasRing}
                  className="animate-pop-in cursor-pointer motion-reduce:animate-none"
                  label={label}
                  onClick={() => onBubbleClick(h.id)}
                >
                  <Icon name={careIcon(bubble.care)} className="size-8" />
                </Button>
                {bubble.bonus && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-sun text-xs leading-none text-ink ring-2 ring-white"
                  >
                    ★
                  </span>
                )}
              </span>
            </Html>
          );
        })}
      {ringHabitat && ringSpecies && (
        <Html key={`ring-${ringHabitat.id}`} position={centreOf(ringHabitat)} center zIndexRange={MAP_LABEL_Z_RANGE} calculatePosition={ringInView}>
          <div
            role="group"
            aria-label={t('careRing.label', { habitat: habitatName(ringHabitat) })}
            className="pointer-events-none relative size-0 animate-pop-in motion-reduce:animate-none"
            {...ISOLATE}
          >
            {CARE_TYPES.map((c, i) => {
              const [x, y] = RING_SLOTS[i]!;
              return (
                <div
                  key={c}
                  className="pointer-events-auto absolute top-0 left-0 w-40 rounded-control shadow-board"
                  style={{ translate: `calc(-50% + ${x}rem) calc(-50% + ${y}rem)` }}
                >
                  <CareButton
                    state={state}
                    habitat={ringHabitat}
                    species={ringSpecies}
                    care={c}
                    emptiness={habitatNeeds(ringHabitat, at)[c]}
                    at={at}
                    withMeter
                    className="w-full"
                  />
                </div>
              );
            })}
          </div>
        </Html>
      )}
    </>
  );
}

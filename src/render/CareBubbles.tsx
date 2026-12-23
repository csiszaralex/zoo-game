import { Html } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import type { SyntheticEvent } from 'react';
import { CARE_TYPES, getSpecies } from '../data';
import { footprint, habitatNeeds, type HabitatObj } from '../game';
import { defName, t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { Button } from '../ui/Button';
import { CareButton } from '../ui/CareButton';
import { usePointed } from '../ui/firstSteps';
import { careBubbleOf } from '../ui/careBubble';
import { Icon } from '../ui/Icon';
import { careIcon } from '../ui/icons';
import { useNow } from '../ui/useNow';
import { tilesCenter } from './tiles';
import { MAP_LABEL_Z_RANGE } from './view';

/**
 * Height of the care bubble (and the centre of its ring menu) over a habitat's centre, in world units, chosen by eye:
 * above the fence (FENCE_HEIGHT) and the largest animals (a model's `length` in MODELS follows the larger of its drawn
 * length and height, at most 1.5, the elephant's), with room to spare. A care's XP gain starts lower at the same centre
 * (FLAT_GAIN_HEIGHT + GAIN_CLEARANCE, gainAnchor), so the bubble does not cover where it appears. A drei Html label is
 * drawn over the canvas, so no model hides the bubble.
 */
export const CARE_BUBBLE_HEIGHT = 2;

/**
 * Where each care button of the ring menu sits, in rem from the ring's centre (x right, y down), in CARE_TYPES order:
 * the four corners around the bubble, wide enough apart that the bubble in the middle stays clear.
 */
const RING_SLOTS: readonly (readonly [number, number])[] = [
  [-6.5, -3.75],
  [6.5, -3.75],
  [-6.5, 3.75],
  [6.5, 3.75],
];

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
}

const centreOf = (h: HabitatObj): [number, number, number] => {
  const [x, , z] = tilesCenter(footprint(h));
  return [x, CARE_BUBBLE_HEIGHT, z];
};

/**
 * Over every habitat that needs care (careBubbleOf) a bubble with the icon of its lowest meter, and around the habitat
 * whose bubble was clicked the ring menu of its four cares. The ring stays open after a care, even once the bubble is
 * gone, until App closes it.
 */
export function CareBubbles({ show, ringHabitatId, onBubbleClick }: CareBubblesProps) {
  const state = useGameStore((s) => s.state);
  const at = useNow();
  const pointed = usePointed('bubble');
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
  return (
    <>
      {show &&
        habitats.map((h) => {
          const bubble = careBubbleOf(h, at);
          if (!bubble) return null;
          const name = defName('habitat', h.defId);
          const care = t(`care.${bubble.care}`);
          return (
            <Html key={h.id} position={centreOf(h)} center zIndexRange={MAP_LABEL_Z_RANGE}>
              <span className="relative block" {...ISOLATE}>
                <Button
                  shape="badge"
                  pointed={pointed && ringHabitatId !== h.id}
                  className="animate-pop-in cursor-pointer motion-reduce:animate-none"
                  label={bubble.bonus ? t('careBubble.labelBonus', { habitat: name, care }) : t('careBubble.label', { habitat: name, care })}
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
        <Html key={`ring-${ringHabitat.id}`} position={centreOf(ringHabitat)} center zIndexRange={MAP_LABEL_Z_RANGE}>
          <div
            role="group"
            aria-label={t('careRing.label', { habitat: defName('habitat', ringHabitat.defId) })}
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

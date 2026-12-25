import { Html } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import type { Group } from 'three';
import { DefPicture, Icon } from '../ui/Icon';
import { THOUGHT_Y, guestAt } from './guestAt';
import { isMissClick } from './pointer';
import { guestsNow, speak, useVisitorChat, type Guest } from './visitorChat';
import type { Thought } from './visitorInterest';
import { MAP_LABEL_Z_RANGE } from './view';

function ThoughtPicture({ thought }: { thought: Thought }) {
  if (thought === 'heart') return <Icon name="heart" className="size-5" />;
  if (thought === 'food') return <Icon name="hot-dog" className="size-6" />;
  return <DefPicture kind="decor" id={thought} className="size-6" />;
}

/** Keeps its label over a walking visitor's head. */
function OverHead({ guest, children }: { guest: Guest; children: ReactNode }) {
  const ref = useRef<Group>(null);
  useFrame(() => ref.current?.position.set(guest.x, THOUGHT_Y, guest.z));
  return (
    <group ref={ref} position={[guest.x, THOUGHT_Y, guest.z]}>
      <Html center pointerEvents="none" className="pointer-events-none" zIndexRange={MAP_LABEL_Z_RANGE}>
        {children}
      </Html>
    </group>
  );
}

interface VisitorBubblesProps {
  /** Whether they show and visitors take clicks (the default mode only, as with the care bubbles). */
  show: boolean;
  /** Set by the scene when a click did something to an object; that click is not the visitor's. Read and cleared here. */
  clickTaken: RefObject<boolean>;
}

/**
 * The icons over the visitors' heads and what the clicked one says. They take no pointer events: a click is matched with
 * the visitors on the screen (guestAt), and only once the scene has had it, so whatever else is under the pointer wins.
 */
export function VisitorBubbles({ show, clickTaken }: VisitorBubblesProps) {
  const get = useThree((s) => s.get);
  // As in CareBubbles: a label mounted before R3F has connected its events would stay blank.
  const connected = useThree((s) => s.events.connected);
  const { thoughts, speech } = useVisitorChat();

  useEffect(() => {
    // Where a press began that may become a click on a visitor. `show` is read at the press: a click that ends a map mode
    // turns it on before this listener gets the click.
    let down: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => {
      clickTaken.current = false;
      down = show && e.target === get().gl.domElement ? { x: e.clientX, y: e.clientY } : null;
    };
    // On the window, so R3F's own listener on the canvas's container has run and `clickTaken` is known.
    const onClick = (e: MouseEvent) => {
      const { gl, camera, size } = get();
      if (!down || clickTaken.current || e.target !== gl.domElement) return;
      if (!isMissClick({ button: e.button, movedPx: Math.hypot(e.clientX - down.x, e.clientY - down.y) })) return;
      const guest = guestAt(guestsNow(), [e.clientX - size.left, e.clientY - size.top], camera, size, camera.zoom);
      if (guest) speak(guest);
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('click', onClick);
    };
  }, [get, show, clickTaken]);

  if (!connected || !show) return null;
  return (
    <>
      {thoughts.map((b) => (
        <OverHead key={b.id} guest={b.guest}>
          <span
            data-thought={b.thought}
            className="grid size-8 animate-pop-in place-items-center rounded-full bg-board/95 shadow-board ring-1 ring-edge motion-reduce:animate-none"
          >
            <ThoughtPicture thought={b.thought} />
          </span>
        </OverHead>
      ))}
      {speech && (
        <OverHead key={speech.id} guest={speech.guest}>
          {/* Grows upward from the head, however many lines it has; the tail points at who speaks. */}
          <span className="block -translate-y-1/2">
            <span
              role="status"
              data-speech
              className="relative block w-max max-w-56 animate-pop-in rounded-control bg-board px-3 py-1.5 text-center text-sm font-bold text-ink shadow-board ring-1 ring-edge after:absolute after:top-full after:left-1/2 after:-translate-x-1/2 after:border-8 after:border-transparent after:border-t-board motion-reduce:animate-none"
            >
              {speech.text}
            </span>
          </span>
        </OverHead>
      )}
    </>
  );
}

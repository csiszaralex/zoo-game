import { useProgress } from '@react-three/drei';
import { useEffect, useRef, useState } from 'react';
import { browserSetting } from '../store/browserSetting';
import { BAR_AHEAD_MS, barSpeed, loadingBusy, loadingDone, parseLoadingTime } from './loading';

/** How often the loading screen checks what still loads, in ms. */
const CHECK_MS = 100;
/** The fade-out, in ms (the `duration-300` below). */
const FADE_MS = 300;

/** The screen itself, which index.html shows before the game's script arrives. React empties the root element, so it is kept here. */
const screen = document.getElementById('loading');
const bar = screen?.querySelector<HTMLElement>('.loading-bar');

/** How long loading took the last time in this browser. */
const { use: useLoadingTime, set: setLoadingTime } = browserSetting('zoo-loading', parseLoadingTime);

/** Sends the bar to `share` (0..1) of its way, reaching it in `ms`. */
function sendBar(share: number, ms: number): void {
  if (!bar) return;
  bar.style.transition = `transform ${ms}ms linear`;
  bar.style.transform = `translateX(${(share - 1) * 100}%)`;
}

/** Images of the interface (its icons, Icon) not yet loaded. */
const pendingImages = () => Array.from(document.images).filter((img) => !img.complete).length;

/**
 * Covers the page while the game starts, until the save is loaded, the scene has drawn and no model, texture or icon
 * is loading any more (loadingBusy, loadingDone), then fades out. The game renders under it, so its models load
 * meanwhile.
 */
export function LoadingScreen({ booted, firstFrame }: { booted: boolean; firstFrame: boolean }) {
  const { active, loaded, total } = useProgress();
  const [phase, setPhase] = useState<'shown' | 'fading' | 'gone'>('shown');
  const holder = useRef<HTMLDivElement>(null);
  // The latest signals for the interval below, which runs from one effect for the screen's whole life.
  const signals = useRef({ booted, firstFrame, active, files: null as number | null });
  useEffect(() => {
    signals.current = { booted, firstFrame, active, files: firstFrame && total > 0 ? loaded / total : null };
  }, [booted, firstFrame, active, loaded, total]);

  useEffect(() => {
    if (!screen) return;
    holder.current?.append(screen);
    // Moving an element starts its animations over: they go on from where they were.
    for (const a of screen.getAnimations({ subtree: true })) a.currentTime = performance.now();
  }, []);

  useEffect(() => {
    if (phase !== 'shown') return;
    // The times count from the opening of the page, for the player has been waiting since then.
    const shownAt = performance.now();
    const expected = useLoadingTime.getState().ms;
    let idleSince = shownAt;
    let shown = 0;
    let last = 0;
    const check = () => {
      const now = performance.now();
      const s = signals.current;
      if (loadingBusy({ booted: s.booted, firstFrame: s.firstFrame, modelsActive: s.active, imagesPending: pendingImages() })) {
        idleSince = now;
      }
      if (loadingDone(now - shownAt, idleSince - shownAt)) {
        setLoadingTime({ ms: now });
        sendBar(1, FADE_MS / 2);
        setPhase('fading');
        return;
      }
      const speed = barSpeed(shown, { now, expected, files: s.files });
      shown += speed * Math.min(now - last, BAR_AHEAD_MS);
      last = now;
      sendBar(shown + speed * BAR_AHEAD_MS, BAR_AHEAD_MS);
    };
    check();
    const timer = setInterval(check, CHECK_MS);
    return () => clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'fading') return;
    const timer = setTimeout(() => setPhase('gone'), FADE_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  if (phase === 'gone') return null;
  return (
    <div
      ref={holder}
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-50 transition-opacity duration-300 motion-reduce:transition-none ${phase === 'fading' ? 'pointer-events-none opacity-0' : ''}`}
    />
  );
}

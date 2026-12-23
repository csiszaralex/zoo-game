import { useProgress } from '@react-three/drei';
import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n/t';
import { loadingBusy, loadingDone } from './loading';

/** How often the loading screen checks what still loads, in ms. */
const CHECK_MS = 100;
/** The fade-out, in ms (the `duration-300` below). */
const FADE_MS = 300;

/** Images on the page not yet loaded (the interface's icons, Icon). */
const pendingImages = () => Array.from(document.images).filter((img) => !img.complete).length;

/**
 * Covers the page while the game starts, until the save is loaded, the scene has drawn and no model, texture or icon
 * is loading any more (loadingBusy, loadingDone), then fades out. The game renders under it, so its models load
 * meanwhile.
 */
export function LoadingScreen({ booted, firstFrame }: { booted: boolean; firstFrame: boolean }) {
  const { active, progress } = useProgress();
  const [phase, setPhase] = useState<'shown' | 'fading' | 'gone'>('shown');
  const idleSince = useRef(0);
  // The latest signals for the interval below, which runs from one effect for the screen's whole life.
  const signals = useRef({ booted, firstFrame, active });
  useEffect(() => {
    signals.current = { booted, firstFrame, active };
  }, [booted, firstFrame, active]);

  useEffect(() => {
    if (phase !== 'shown') return;
    const shownAt = performance.now();
    const timer = setInterval(() => {
      const now = performance.now() - shownAt;
      const s = signals.current;
      if (loadingBusy({ booted: s.booted, firstFrame: s.firstFrame, modelsActive: s.active, imagesPending: pendingImages() })) {
        idleSince.current = now;
      }
      if (loadingDone(now, idleSince.current)) setPhase('fading');
    }, CHECK_MS);
    return () => clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'fading') return;
    const timer = setTimeout(() => setPhase('gone'), FADE_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  if (phase === 'gone') return null;
  // The bar: a quarter for the save, the rest for the files (drei's progress counts the files asked for so far).
  const shown = booted ? 25 + (active ? progress : 100) * 0.75 : 10;
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-mint text-ink transition-opacity duration-300 motion-reduce:transition-none ${phase === 'fading' ? 'pointer-events-none opacity-0' : ''}`}
    >
      <p className="text-xl font-extrabold">{t('boot.loading')}</p>
      <div className="h-3 w-64 overflow-hidden rounded-full bg-leaf-soft shadow-board">
        <div className="h-full rounded-full bg-leaf transition-[width] duration-200" style={{ width: `${Math.round(shown)}%` }} />
      </div>
    </div>
  );
}

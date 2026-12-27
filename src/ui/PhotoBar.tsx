import { useCallback, useEffect, useState } from 'react';
import { t } from '../i18n/t';
import { isFreeKey } from '../render/keys';
import { PHOTO_LIGHTS, endPhoto, photoName, setPhotoLight, takePhoto, usePhotoMode } from '../render/photo';
import { now } from '../store/gameStore';
import { Button } from './Button';
import { downloadBlob } from './download';
import { Icon } from './Icon';
import { Sign } from './Sign';

/** How long the bar says that the picture is saved. */
const NOTE_MS = 2500;

/**
 * Photo mode's only controls, at the bottom: the light of the picture, the shutter (Space too) and the way out (Escape is
 * App's). None of it gets into the picture, which is drawn from the scene alone.
 */
export function PhotoBar() {
  const light = usePhotoMode((s) => s.light);
  // The pictures taken so far (each flashes anew), and what became of the last one while the bar says so.
  const [taken, setTaken] = useState(0);
  const [note, setNote] = useState<'saved' | 'failed' | null>(null);

  const shoot = useCallback(() => {
    setTaken((n) => n + 1);
    takePhoto()
      .then((picture) => {
        if (picture) downloadBlob(picture, photoName(now()));
        setNote(picture ? 'saved' : 'failed');
      })
      .catch((err: unknown) => {
        console.error('Taking the photo failed', err);
        setNote('failed');
      });
  }, []);
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), NOTE_MS);
    return () => clearTimeout(timer);
  }, [note, taken]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' || e.repeat || !isFreeKey(e)) return;
      // Space presses the button the keyboard has moved to.
      if (e.target instanceof HTMLElement && e.target.closest('button')) return;
      e.preventDefault();
      shoot();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shoot]);

  return (
    <div className="pointer-events-none absolute inset-0">
      {taken > 0 && <div key={taken} className="absolute inset-0 animate-flash bg-white opacity-0 motion-reduce:animate-none" />}
      <div className="absolute inset-x-0 bottom-3 flex flex-col items-center gap-2 px-2">
        <p role="status" className="text-sm font-bold">
          {note && <span className={`flex items-center gap-2 rounded-full px-4 py-2 text-white shadow-board ring-2 ring-white ${note === 'saved' ? 'bg-leaf' : 'bg-berry'}`}><Sign bad={note !== 'saved'} />{t(`photo.${note}`)}</span>}
        </p>
        <div
          role="group"
          aria-label={t('photo.title')}
          // A button clicked with the mouse gives the focus back, so Space takes the next picture.
          onPointerUp={() => (document.activeElement as HTMLElement | null)?.blur()}
          className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-board bg-board/90 p-2 text-ink shadow-board ring-1 ring-edge backdrop-blur"
        >
          <div role="group" aria-label={t('photo.light')} className="flex gap-1">
            {PHOTO_LIGHTS.map((l) => (
              <Button key={l} pressed={l === light} onClick={() => setPhotoLight(l)}>
                {t(`photo.light.${l}`)}
              </Button>
            ))}
          </div>
          <Button variant="primary" shape="wide" onClick={shoot}>
            <span className="flex items-center gap-2">
              <Icon name="camera" className="size-5" />
              {t('photo.shoot')}
            </span>
          </Button>
          <Button onClick={endPhoto}>{t('photo.exit')}</Button>
        </div>
      </div>
    </div>
  );
}

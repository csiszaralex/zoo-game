import { useThree } from '@react-three/fiber';
import { useEffect, type ReactNode } from 'react';
import { setShutter, usePhotoMode } from './photo';

/** What speaks to the player and does not belong to the park (the markers and labels on the map): not there in photo mode. */
export function HiddenInPhoto({ children }: { children: ReactNode }) {
  return usePhotoMode((s) => s.on) ? null : children;
}

/** Lets takePhoto draw the scene, over `background` where the scene leaves the canvas empty. */
export function PhotoShutter({ background }: { background: string }) {
  const get = useThree((s) => s.get);
  useEffect(() => {
    setShutter(() => {
      const { gl, scene, camera } = get();
      // Drawn right before the copy: the browser empties the canvas once it has shown a frame.
      gl.render(scene, camera);
      const { width, height } = gl.domElement;
      const picture = document.createElement('canvas');
      picture.width = width;
      picture.height = height;
      const into = picture.getContext('2d');
      if (!into) throw new Error('No 2D canvas for the photo');
      into.fillStyle = background;
      into.fillRect(0, 0, width, height);
      into.drawImage(gl.domElement, 0, 0);
      return picture;
    });
    return () => setShutter(null);
  }, [get, background]);
  return null;
}

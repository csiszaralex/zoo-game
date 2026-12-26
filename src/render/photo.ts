import { create } from 'zustand';

/** The light of the picture: the park's own (dayTime), or a chosen part of its day, so nobody has to wait for the night. */
export const PHOTO_LIGHTS = ['now', 'day', 'sunset', 'night'] as const;
export type PhotoLight = (typeof PHOTO_LIGHTS)[number];

interface PhotoMode {
  /** Whether photo mode is on: nothing but the park shows (HiddenInPhoto), and a click on the map does nothing. */
  on: boolean;
  light: PhotoLight;
}

export const usePhotoMode = create<PhotoMode>()(() => ({ on: false, light: 'now' }));

export const startPhoto = (): void => usePhotoMode.setState({ on: true, light: 'now' });
export const endPhoto = (): void => usePhotoMode.setState({ on: false, light: 'now' });
export const setPhotoLight = (light: PhotoLight): void => usePhotoMode.setState({ light });

/** Draws the view as it is now and returns it as a canvas of its own; set while the scene is mounted (PhotoShutter). */
type Shutter = () => HTMLCanvasElement;
let shutter: Shutter | null = null;
export function setShutter(s: Shutter | null): void {
  shutter = s;
}

/** The current view as a PNG, or null when there is no scene or the browser cannot make the file. */
export async function takePhoto(): Promise<Blob | null> {
  const picture = shutter?.();
  return picture ? new Promise((resolve) => picture.toBlob(resolve, 'image/png')) : null;
}

/** `zoo-foto-2026-12-26-153012.png`, by the local time of `at`: pictures taken one after the other sort in order. */
export const photoName = (at: number): string => `zoo-foto-${new Date(at).toLocaleString('sv-SE').replace(' ', '-').replaceAll(':', '')}.png`;

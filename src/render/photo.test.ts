import { expect, it } from 'vitest';
import { photoName, setShutter, takePhoto } from './photo';

it('photoName gives the local day and time without characters a file name cannot have', () => {
  expect(photoName(new Date(2026, 11, 6, 9, 5, 3).getTime())).toBe('zoo-foto-2026-12-06-090503.png');
});

it('takePhoto makes a PNG of what the shutter draws, and nothing without a scene', async () => {
  expect(await takePhoto()).toBeNull();
  const png = new Blob(['x'], { type: 'image/png' });
  setShutter(() => ({ toBlob: (done: BlobCallback, type: string) => done(type === 'image/png' ? png : null) }) as unknown as HTMLCanvasElement);
  expect(await takePhoto()).toBe(png);
  setShutter(null);
});

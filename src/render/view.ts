/**
 * Rotation of the isometric camera around the vertical axis (IsoCamera): it looks from +x and +z toward the grid
 * center, so the +x and +z sides of an object face the viewer.
 */
export const CAMERA_AZIMUTH = Math.PI / 4;

/** Downward tilt of the isometric camera (IsoCamera) from the horizontal. */
export const CAMERA_ELEVATION = (35 * Math.PI) / 180;

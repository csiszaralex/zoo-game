import { Color, type ColorRepresentation } from 'three';
import { useDaySettings } from './daySetting';
import { PALETTE } from './palette';
import { usePhotoMode, type PhotoLight } from './photo';

// The park's own slow day (render only: nothing in the game depends on it). It follows the clock, so it is not saved and
// every visit finds another part of the day.

const MINUTE = 60_000;
/** One day of the park: 15 minutes of daylight, 3 of sunset, 4 of night and 2 of dawn. */
export const DAY_MS = 24 * MINUTE;

/** The light over the park at one moment (DayLight, LampLights). */
export interface Sky {
  /** The hemisphere light: its colour from above, from the ground, and its strength. */
  above: Color;
  below: Color;
  ambient: number;
  /** The directional light, which casts the shadows. Its direction never changes: wandering shadows would shimmer. */
  sun: Color;
  sunStrength: number;
  fog: Color;
  /** How brightly the lamps burn, 0 to 1. */
  lamps: number;
}

const sky = (above: ColorRepresentation, below: ColorRepresentation, ambient: number, sun: ColorRepresentation, sunStrength: number, fog: ColorRepresentation, lamps: number): Sky => ({
  above: new Color(above),
  below: new Color(below),
  ambient,
  sun: new Color(sun),
  sunStrength,
  fog: new Color(fog),
  lamps,
});

/** Warm sky light from above (a bluish one turned the grid's green grey) and bounce light from the meadow around the grid. */
export const DAYLIGHT: Readonly<Sky> = sky(PALETTE.skyLight, PALETTE.meadow, 0.9, PALETTE.sunlight, 1.6, PALETTE.haze, 0);
const NIGHT: Readonly<Sky> = sky(PALETTE.nightSky, PALETTE.nightGround, 1, PALETTE.moonlight, 0.95, PALETTE.nightHaze, 1);

/** The light at these minutes of the day; between two of them it changes evenly. The first one closes the day too. */
const DAY: readonly { at: number; sky: Readonly<Sky> }[] = [
  { at: 0, sky: DAYLIGHT },
  { at: 11, sky: DAYLIGHT },
  { at: 15, sky: sky('#ffeccb', PALETTE.meadow, 0.88, '#ffdca6', 1.6, '#eee3c8', 0) },
  { at: 16.5, sky: sky('#ffdccb', '#a3a583', 0.85, '#ffb083', 1.45, '#efc2a0', 0.6) },
  { at: 18, sky: NIGHT },
  { at: 22, sky: NIGHT },
  { at: 23, sky: sky('#e6d3e6', '#8fa67e', 0.85, '#ffc2a2', 1.1, '#e3cbd2', 0.4) },
  { at: DAY_MS / MINUTE, sky: DAYLIGHT },
];

/** Sets `out` to the light at clock time `at` (ms). */
export function skyAt(at: number, out: Sky): Sky {
  const minute = (((at % DAY_MS) + DAY_MS) % DAY_MS) / MINUTE;
  const next = Math.max(1, DAY.findIndex((k) => k.at > minute));
  const [a, b] = [DAY[next - 1]!, DAY[next]!];
  return mixSky(a.sky, b.sky, (minute - a.at) / (b.at - a.at), out);
}

function mixSky(a: Readonly<Sky>, b: Readonly<Sky>, t: number, out: Sky): Sky {
  const mix = (x: number, y: number) => x + (y - x) * t;
  out.above.lerpColors(a.above, b.above, t);
  out.below.lerpColors(a.below, b.below, t);
  out.ambient = mix(a.ambient, b.ambient);
  out.sun.lerpColors(a.sun, b.sun, t);
  out.sunStrength = mix(a.sunStrength, b.sunStrength);
  out.fog.lerpColors(a.fog, b.fog, t);
  out.lamps = mix(a.lamps, b.lamps);
  return out;
}

/** A Sky of its own to write into (skyAt). */
export const newSky = (): Sky => mixSky(DAYLIGHT, DAYLIGHT, 0, sky(0, 0, 0, 0, 0, 0, 0));

/** The moment of the day (ms) each light of photo mode shows. */
const PHOTO_MOMENT: Readonly<Record<Exclude<PhotoLight, 'now'>, number>> = { day: 0, sunset: 16.5 * MINUTE, night: 20 * MINUTE };

/** The light now, written into `out`: the one chosen for a photo, else by the player's setting. */
export function currentSky(at: number, out: Sky): Sky {
  const { light } = usePhotoMode.getState();
  if (light !== 'now') return skyAt(PHOTO_MOMENT[light], out);
  return skyAt(useDaySettings.getState().alwaysDay ? 0 : at, out);
}

import { describe, expect, it } from 'vitest';
import { parseDaySettings, setDay } from './daySetting';
import { endPhoto, setPhotoLight, startPhoto } from './photo';
import { DAYLIGHT, DAY_MS, currentSky, newSky, skyAt } from './dayTime';

const MINUTE = 60_000;
const at = (minute: number) => skyAt(minute * MINUTE, newSky());

describe('skyAt', () => {
  it('is plain daylight with the lamps out for the first half of the day', () => {
    for (const minute of [0, 5, 11]) expect(at(minute)).toEqual(DAYLIGHT);
  });

  it('is dimmer and bluish at night, with the lamps burning', () => {
    for (const minute of [18, 20, 22]) {
      const night = at(minute);
      expect(night.lamps).toBeCloseTo(1);
      expect(night.sunStrength).toBeLessThan(DAYLIGHT.sunStrength);
      expect(night.sun.b).toBeGreaterThan(night.sun.r);
    }
  });

  it('never jumps, not even from one day to the next', () => {
    const step = 0.05;
    for (let minute = 0; minute < 24; minute += step) {
      const [a, b] = [at(minute), at(minute + step)];
      for (const part of ['ambient', 'sunStrength', 'lamps'] as const) expect(Math.abs(a[part] - b[part]), `${part} at ${minute}`).toBeLessThan(0.05);
      for (const part of ['above', 'below', 'sun', 'fog'] as const) {
        const jump = Math.max(...a[part].toArray().map((v, i) => Math.abs(v - b[part].toArray()[i]!)));
        expect(jump, `${part} at ${minute}`).toBeLessThan(0.05);
      }
    }
  });

  it('comes back every day, also before 1970', () => {
    expect(at(20 + 3 * 24)).toEqual(at(20));
    expect(skyAt(-4 * MINUTE, newSky())).toEqual(at(DAY_MS / MINUTE - 4));
  });
});

it('the player can keep the daylight', () => {
  const night = 20 * MINUTE;
  setDay({ alwaysDay: true });
  expect(currentSky(night, newSky())).toEqual(DAYLIGHT);
  setDay({ alwaysDay: false });
  expect(currentSky(night, newSky())).toEqual(at(20));
});

it('a photo has the light chosen for it, whatever the time and the setting, until photo mode ends', () => {
  setDay({ alwaysDay: true });
  startPhoto();
  setPhotoLight('night');
  expect(currentSky(0, newSky()).lamps).toBe(1);
  setPhotoLight('sunset');
  expect(currentSky(0, newSky())).toEqual(at(16.5));
  endPhoto();
  expect(currentSky(0, newSky())).toEqual(DAYLIGHT);
  setDay({ alwaysDay: false });
});

it('parseDaySettings lets the day pass unless the setting says otherwise', () => {
  expect([null, 3, {}, { alwaysDay: 'yes' }, { alwaysDay: true }].map((raw) => parseDaySettings(raw).alwaysDay)).toEqual([false, false, false, false, true]);
});

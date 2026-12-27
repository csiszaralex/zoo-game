import { expect, it } from 'vitest';
import { t } from '../i18n/t';
import { HELP_KEYS, HELP_TOPICS, helpLines } from './help';
import { appShortcutOf } from './shortcuts';

const PARK = { level: 1, traits: [] };

it('every topic fills in all of its numbers', () => {
  for (const topic of HELP_TOPICS) {
    if (topic === 'keys') continue;
    for (const line of helpLines(topic, PARK)) expect(line, line).not.toMatch(/[{}]|NaN|Infinity|undefined/);
  }
});

it('says what the rules are today', () => {
  expect(helpLines('care', PARK).join(' ')).toContain('6 órán át 20%-kal vonzóbb');
  expect(helpLines('breeding', PARK).join(' ')).toContain('1 és 4 óra között');
  expect(helpLines('premium', PARK).join(' ')).toContain('Párosításkor 3 és 6 közötti prémiumért');
});

it('goes by the traits of the park', () => {
  expect(helpLines('care', { level: 40, traits: ['caring'] }).join(' ')).toContain('30%-kal vonzóbb');
  expect(helpLines('safari', { level: 50, traits: ['explorer'] }).join(' ')).toContain('12 üzemanyaggal indulsz');
});

it('lists every letter shortcut the game has', () => {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter((key) => appShortcutOf({ key, repeat: false }) !== null);
  const listed = HELP_KEYS.map((k) => k.key).filter((k) => /^[A-Z]$/.test(k));
  expect(listed.sort()).toEqual(letters);
  for (const { does } of HELP_KEYS) expect(t(does)).toBeTruthy();
});

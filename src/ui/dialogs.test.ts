import { expect, it } from 'vitest';
import { firstDialog } from './dialogs';
import { trappedStep } from './focusTrap';

it('shows one dialog at a time: the news of a level first, the sign-in offer last', () => {
  expect(firstDialog([])).toBeNull();
  expect(firstDialog(['account', 'birthday', 'level-up', 'away'])).toBe('level-up');
  expect(firstDialog(['account', 'birthday'])).toBe('birthday');
  expect(firstDialog(['level-up', 'choice'])).toBe('choice');
});

it('keeps Tab in the dialog: around its ends, and in from outside', () => {
  expect(trappedStep(0, 3, false)).toBeNull();
  expect(trappedStep(2, 3, false)).toBe(0);
  expect(trappedStep(0, 3, true)).toBe(2);
  expect(trappedStep(-1, 3, false)).toBe(0);
  expect(trappedStep(-1, 3, true)).toBe(2);
});

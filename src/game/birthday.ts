import type { GameState } from './types';

// The park's birthday: every year on the day it was opened, on the calendar of the player's device. Each one gives a cake for
// the park that can be put down any time later, so nobody has to be there on the day.

/** The park's birthday number `year`; one opened on 29 February has it on 1 March in the other years. */
export function birthdayAt(state: Pick<GameState, 'createdAt'>, year: number): number {
  const opened = new Date(state.createdAt);
  return new Date(opened.getFullYear() + year, opened.getMonth(), opened.getDate()).getTime();
}

/** How many birthdays the park has had by `at`. */
export function parkAge(state: Pick<GameState, 'createdAt'>, at: number): number {
  const years = new Date(at).getFullYear() - new Date(state.createdAt).getFullYear();
  return Math.max(0, at < birthdayAt(state, years) ? years - 1 : years);
}

/** The birthday to celebrate now: the last one, when the player has not seen it yet (seeBirthday), else null. */
export function newBirthday(state: Pick<GameState, 'createdAt' | 'birthdaySeen'>, at: number): number | null {
  const age = parkAge(state, at);
  return age > state.birthdaySeen ? age : null;
}

/** Whether the cake of birthday `year` stands in the park. */
export const cakeStands = (state: Pick<GameState, 'objects'>, year: number): boolean =>
  state.objects.some((o) => o.kind === 'birthday' && o.defId === String(year));

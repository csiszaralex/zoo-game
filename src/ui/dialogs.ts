import { useLayoutEffect } from 'react';
import { create } from 'zustand';

/**
 * Every dialog that covers the page, in the order they are shown when several have something to say: first the ones the game
 * cannot go on without or the player has just asked for, then the news, and last what can wait for another day.
 */
const ORDER = ['choice', 'area', 'touch', 'first-cub', 'level-up', 'away', 'celebration', 'birthday', 'account'] as const;
export type DialogId = (typeof ORDER)[number];

/** The dialogs with something to say now, shown or waiting. */
export const useDialogStore = create<{ wanting: readonly DialogId[] }>()(() => ({ wanting: [] }));

/** Whose turn it is. */
export const firstDialog = (wanting: readonly DialogId[]): DialogId | null => ORDER.find((id) => wanting.includes(id)) ?? null;

/** Whether dialog `id`, which has something to say while the caller is on the page, may be shown now. */
export function useDialogTurn(id: DialogId): boolean {
  useLayoutEffect(() => {
    useDialogStore.setState((s) => ({ wanting: [...s.wanting, id] }));
    return () =>
      useDialogStore.setState((s) => {
        const at = s.wanting.indexOf(id);
        return { wanting: s.wanting.filter((_, i) => i !== at) };
      });
  }, [id]);
  return useDialogStore((s) => firstDialog(s.wanting) === id);
}

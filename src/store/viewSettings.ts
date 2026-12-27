import { create } from 'zustand';
import { browserSetting } from './browserSetting';

/** Sizes of the interface's text to choose from, in percent of the browser's own. Everything measured in rem grows with it. */
export const TEXT_SIZES = [100, 115, 130] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

export interface ViewSettings {
  textSize: TextSize;
  /** Whether decorative motion is off; null follows the operating system. */
  lessMotion: boolean | null;
}

export function parseViewSettings(raw: unknown): ViewSettings {
  const stored: Partial<Record<keyof ViewSettings, unknown>> = typeof raw === 'object' && raw !== null ? raw : {};
  return {
    textSize: TEXT_SIZES.find((s) => s === stored.textSize) ?? 100,
    lessMotion: typeof stored.lessMotion === 'boolean' ? stored.lessMotion : null,
  };
}

const { use: useViewSettings, set } = browserSetting('zoo-view', parseViewSettings);
export { useViewSettings };

const osQuery = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
/** Whether the operating system asks for less motion, kept up to date. */
const useOsMotion = create<{ less: boolean }>()(() => ({ less: osQuery?.matches ?? false }));
osQuery?.addEventListener('change', (e) => useOsMotion.setState({ less: e.matches }));

/** Whether decorative motion is off now, for the frame loops; components use useLessMotion. */
export const lessMotion = (): boolean => useViewSettings.getState().lessMotion ?? useOsMotion.getState().less;

export function useLessMotion(): boolean {
  const chosen = useViewSettings((s) => s.lessMotion);
  const os = useOsMotion((s) => s.less);
  return chosen ?? os;
}

/** The clock (or the progress) of a decorative motion on the map: it stands at 0 while motion is off, so the motion rests in its starting pose. */
export const motionTime = (elapsed: number): number => (lessMotion() ? 0 : elapsed);

export const setTextSize = (textSize: TextSize): void => set({ textSize });
/** Turns decorative motion off or on; the operating system's own answer is not stored, so a later change of it is followed. */
export const setLessMotion = (less: boolean): void => set({ lessMotion: less === useOsMotion.getState().less ? null : less });

/** Keeps the page's root element at the chosen view: its font size, and `data-less-motion`, which the motion-reduce variant reads (src/index.css). */
export function startView(root: HTMLElement): void {
  const apply = () => {
    root.style.fontSize = `${useViewSettings.getState().textSize}%`;
    root.toggleAttribute('data-less-motion', lessMotion());
  };
  apply();
  useViewSettings.subscribe(apply);
  useOsMotion.subscribe(apply);
}

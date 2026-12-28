import { create } from 'zustand';
import { flushSave } from '../store/gameStore';

/** How often a page left open asks whether there is a new version. */
const LOOK_MS = 60 * 60 * 1000;

/** Chrome's and Edge's offer to install the page; the other browsers have no such event. */
interface InstallOffer extends Event {
  prompt(): Promise<unknown>;
}

interface OfflineState {
  /** A newer version has arrived while this page runs. */
  update: boolean;
  offer: InstallOffer | null;
}

const useOfflineStore = create<OfflineState>()(() => ({ update: false, offer: null }));

export const useUpdate = (): boolean => useOfflineStore((s) => s.update);
export const useInstallable = (): boolean => useOfflineStore((s) => s.offer !== null);

export const putOffUpdate = (): void => useOfflineStore.setState({ update: false });

/** Starts the new version once the park is stored; rejects, with the page left running, when it cannot be. */
export async function startUpdate(): Promise<void> {
  await flushSave();
  window.location.reload();
}

/** Shows the browser's own question. An offer can be used once; the browser makes a new one if it was turned down. */
export async function install(): Promise<void> {
  const { offer } = useOfflineStore.getState();
  useOfflineStore.setState({ offer: null });
  await offer?.prompt();
}

/** Listens from the script's start, since the browser may make its offer before the game has loaded. */
export function hearInstallOffer(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    // Kept for the button in the settings instead of the browser's own bar over the game.
    e.preventDefault();
    useOfflineStore.setState({ offer: e as InstallOffer });
  });
  window.addEventListener('appinstalled', () => useOfflineStore.setState({ offer: null }));
}

/** Whether the player pays for the traffic, as far as the browser tells: the whole game is some 17 MB, a start only 2. */
function sparesData(): boolean {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean; type?: string } };
  return connection?.saveData === true || connection?.type === 'cellular';
}

/**
 * Whether the server's page starts another script than this one runs. After a release a new page is already the new version when
 * its worker takes over, so the worker changing says nothing by itself.
 */
async function isOutdated(): Promise<boolean> {
  const script = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.getAttribute('src');
  const response = await fetch('/', { cache: 'no-store' });
  return !!script && response.ok && !(await response.text()).includes(script);
}

/**
 * Keeps the game in the browser (worker.js) and watches for new versions. Called once the game runs, so the files it needs come
 * first. Where traffic costs it is not begun (sparesData), but a worker already there goes on updating.
 */
export function startOffline(): () => void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || sparesData()) return () => {};
  const workers = navigator.serviceWorker;
  const onChange = () => {
    isOutdated()
      .then((outdated) => {
        if (outdated) useOfflineStore.setState({ update: true });
      })
      .catch((err: unknown) => console.warn('Cannot tell whether there is a new version', err));
  };
  let looked = Date.now();
  const look = () => {
    if (document.hidden || Date.now() - looked < LOOK_MS) return;
    looked = Date.now();
    // Fails without a connection; the next look tries again.
    workers.getRegistration().then((r) => r?.update()).catch(() => {});
  };
  workers.addEventListener('controllerchange', onChange);
  document.addEventListener('visibilitychange', look);
  const timer = setInterval(look, LOOK_MS / 4);
  workers.register('/sw.js').catch((err: unknown) => console.warn('The game cannot be kept for playing offline', err));
  return () => {
    workers.removeEventListener('controllerchange', onChange);
    document.removeEventListener('visibilitychange', look);
    clearInterval(timer);
  };
}

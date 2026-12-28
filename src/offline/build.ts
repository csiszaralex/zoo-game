import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { hu } from '../i18n/hu';

/** Only for the pages that show a shared link, never asked for by the game. */
const NOT_KEPT = ['/brand/share.jpg'];

/** The files of public/ the game asks for, as assetUrl does: those in its folders. */
export const keptFiles = (hashes: Readonly<Record<string, string>>): string[] =>
  Object.entries(hashes)
    .filter(([path]) => path.lastIndexOf('/') > 0 && !NOT_KEPT.includes(path))
    .map(([path, hash]) => `${path}?v=${hash}`);

/** What the game looks like as an installed app. */
function manifest(hashes: Readonly<Record<string, string>>): string {
  const icon = (path: string, sizes: string, purpose: string) => ({ src: `${path}?v=${hashes[path]}`, sizes, type: 'image/png', purpose });
  return JSON.stringify({
    id: '/',
    start_url: '/',
    scope: '/',
    lang: 'hu',
    name: hu['game.name'],
    short_name: hu['game.name'],
    description: hu['game.description'],
    display: 'standalone',
    // As in index.html: the loading screen's sky and the theme colour.
    background_color: '#f0f8ec',
    theme_color: '#2c8642',
    icons: [icon('/brand/icon-192.png', '192x192', 'any'), icon('/brand/icon-512.png', '512x512', 'any'), icon('/brand/icon-maskable-512.png', '512x512', 'maskable')],
  });
}

/** The text of the service worker of a build: worker.js after what it keeps. */
export function workerText(page: string, files: readonly string[]): string {
  const version = createHash('sha256').update(JSON.stringify([page, files])).digest('hex').slice(0, 8);
  return `const OFFLINE = ${JSON.stringify({ version, page, files })};\n${readFileSync('src/offline/worker.js', 'utf8')}`;
}

/** Writes the service worker and the app's manifest beside the finished game; the development server has neither. */
export function offline(hashes: Readonly<Record<string, string>>): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'link', attrs: { rel: 'manifest', href: '/manifest.webmanifest' }, injectTo: 'head' }],
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const page = bundle['index.html'];
        if (page?.type !== 'asset') throw new Error('The build has no index.html to keep');
        const built = Object.keys(bundle).filter((name) => name.startsWith('assets/')).map((name) => `/${name}`);
        this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifest(hashes) });
        this.emitFile({ type: 'asset', fileName: 'sw.js', source: workerText(String(page.source), [...built, ...keptFiles(hashes)]) });
      },
    },
  };
}

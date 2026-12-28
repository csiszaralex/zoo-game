import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { hu } from './src/i18n/hu'
import { offline } from './src/offline/build'

/** The commit being built, for error reports (src/ui/errorReport.ts). Cloudflare Pages gives it in its environment. */
function appVersion(): string {
  const sha = process.env.CF_PAGES_COMMIT_SHA
  if (sha) return sha.slice(0, 7)
  try {
    return execSync('git rev-parse --short=7 HEAD', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return 'unknown'
  }
}

const PUBLIC_DIR = 'public'

/** A short hash of every file in the folders of public/, by its address: for assetUrl (src/assetUrl.ts). */
function assetHashes(): Record<string, string> {
  const files = readdirSync(PUBLIC_DIR, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && !f.name.endsWith('.md'))
  return Object.fromEntries(
    files
      .map((f) => join(f.parentPath, f.name))
      .map((path) => [path.slice(PUBLIC_DIR.length).replaceAll('\\', '/'), createHash('sha256').update(readFileSync(path)).digest('hex').slice(0, 8)] as const)
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  )
}

/** Where the game is played: a shared link's picture needs a whole address. */
const SITE = 'https://zoo-game.csalex.dev'

/** Fills in what index.html cannot look up: its texts (`{{boot.loading}}`), the site, and the hashes of its files, like assetUrl. */
function pageValues(hashes: Record<string, string>): Plugin {
  const values: Record<string, string> = { ...hu, site: SITE }
  return {
    name: 'page-values',
    transformIndexHtml: (html) =>
      html
        .replace(/{{([\w.]+)}}/g, (_, key: string) => {
          const value = values[key]
          if (value === undefined) throw new Error(`index.html: no value for ${key}`)
          return value
        })
        .replace(/\/(?:loading|brand)\/[\w-]+\.\w+/g, (path) => (hashes[path] ? `${path}?v=${hashes[path]}` : path)),
  }
}

export default defineConfig(({ command }) => {
  const hashes = command === 'build' ? assetHashes() : {}
  return {
    define: {
      __APP_VERSION__: JSON.stringify(appVersion()),
      __ASSET_HASHES__: JSON.stringify(hashes),
    },
    plugins: [react(), tailwindcss(), pageValues(hashes), offline(hashes)],
    // The licences of the libraries in the script, which the settings panel links to (SettingsPanel).
    build: { license: { fileName: 'licenses.txt' } },
    // Always the same dev port: if it is taken, fail instead of moving to the next free one.
    server: { port: 5173, strictPort: true },
  }
})

import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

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

export default defineConfig(({ command }) => {
  const hashes = command === 'build' ? assetHashes() : {}
  return {
    define: {
      __APP_VERSION__: JSON.stringify(appVersion()),
      __ASSET_HASHES__: JSON.stringify(hashes),
    },
    plugins: [react(), tailwindcss()],
    // Always the same dev port: if it is taken, fail instead of moving to the next free one.
    server: { port: 5173, strictPort: true },
  }
})

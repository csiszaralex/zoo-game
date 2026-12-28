import { defineConfig } from '@playwright/test'

const PORT = 4199

/**
 * Browser tests of the finished build (e2e/*.e2e.ts), run with `pnpm test:e2e`. They use the installed Chrome, which the
 * CI runner has too, and draw on the processor (SwiftShader), so they need no graphics card and look the same everywhere.
 */
export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.ts',
  outputDir: 'node_modules/.cache/e2e',
  timeout: 90_000,
  expect: { timeout: 30_000 },
  // Each game draws a whole 3D scene on the processor, so more at once only slow each other down.
  workers: process.env.CI ? 1 : 2,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: 'chrome',
    viewport: { width: 1280, height: 720 },
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
    screenshot: 'only-on-failure',
    // A service worker would answer before the routes of the tests; the offline test allows it.
    serviceWorkers: 'block',
  },
  webServer: {
    command: `pnpm exec vite build && pnpm exec vite preview --port ${PORT} --strictPort`,
    port: PORT,
    reuseExistingServer: false,
  },
})

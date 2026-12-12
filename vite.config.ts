import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Always the same dev port: if it is taken, fail instead of moving to the next free one.
  server: { port: 5173, strictPort: true },
})

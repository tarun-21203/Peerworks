/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Local dev: the frontend uses relative /api/v1, so the dev server
    // proxies backend paths to Spring Boot.
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
  // Component tests (npm test) run in a simulated browser.
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
})

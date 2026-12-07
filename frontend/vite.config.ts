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
    // Full MUI pages in jsdom take 3-4s per test under parallel load (about 1.4s of it is the
    // first render in a file), and the shared CI runner is slower still, so the 5s default
    // timed out on correct tests. 15s leaves room without hiding a real hang.
    testTimeout: 15000,
    // Line coverage (v8 provider): `npm run test:coverage` prints the text
    // report and writes coverage/coverage-summary.json and coverage/index.html.
    // `include` counts every source file, not only the ones some test happens
    // to import, so a page without tests shows up as uncovered. The 75% line
    // threshold mirrors the backend's JaCoCo gate; the run fails below it.
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'html'],
      include: ['src/**/*.{ts,tsx}'],
      // Test code, the test helpers and the browser entry point are not app logic under test.
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx', 'src/**/*.d.ts'],
      thresholds: {
        lines: 75,
      },
    },
  },
})

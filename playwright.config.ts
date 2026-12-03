// Playwright specs in e2e/ run against production by default:
//   npx playwright test                       -> https://moroccoaitour.com
//   E2E_BASE=http://localhost:4173 npx playwright test   -> local `vite preview`
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  retries: 1,
  reporter: [['list']],
  outputDir: 'test-results',
  use: {
    baseURL: process.env.E2E_BASE ?? 'https://moroccoaitour.com',
    screenshot: 'only-on-failure',
    trace: 'off',
  },
});

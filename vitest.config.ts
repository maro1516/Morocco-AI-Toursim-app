
import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './test/setup.ts',
    // e2e/ holds Playwright specs, run with `npx playwright test`.
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
});

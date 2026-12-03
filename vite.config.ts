import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';

// Lists every built file so the service worker can save the whole app for
// offline use (Sahara mode) right after the first visit or install.
const precacheManifest = (): Plugin => ({
  name: 'precache-manifest',
  apply: 'build',
  generateBundle(_, bundle) {
    const files = Object.keys(bundle).filter((f) => f.startsWith('assets/')).map((f) => `/${f}`);
    this.emitFile({ type: 'asset', fileName: 'precache-manifest.json', source: JSON.stringify(files) });
  },
});

// Large libraries get their own chunks so app updates do not re-download them.
const VENDOR_CHUNKS: Record<string, string[]> = {
  react: ['react', 'react-dom'],
  maps: ['leaflet', 'react-leaflet'],
  charts: ['recharts'],
  supabase: ['@supabase/supabase-js'],
  motion: ['framer-motion'],
};

// Release id shown in error reports: CI passes the commit SHA, local builds use the build date.
process.env.VITE_RELEASE ??= `local-${new Date().toISOString().slice(0, 16)}`;

export default defineConfig({
  server: { port: 3000, host: '0.0.0.0' },
  plugins: [react(), precacheManifest()],
  resolve: { alias: { '@': path.resolve(__dirname, '.') } },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          return Object.keys(VENDOR_CHUNKS).find((name) =>
            VENDOR_CHUNKS[name].some((pkg) => id.includes(`/node_modules/${pkg}/`)),
          );
        },
      },
    },
  },
});

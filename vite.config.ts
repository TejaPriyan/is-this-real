import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// VITE_BASE lets GitHub Pages serve from /<repo>/ (see README). Default "/" for Netlify/local.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [react()],
  // c2pa-web ships a WASM binary + a web worker. Letting Vite pre-bundle it can break
  // the worker/WASM URL resolution, so keep it out of dep optimization.
  // TODO(verify): confirm against the current c2pa-web "Using with Vite" docs.
  optimizeDeps: { exclude: ['@contentauth/c2pa-web'] },
  worker: { format: 'es' },
  build: { target: 'es2022' },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});

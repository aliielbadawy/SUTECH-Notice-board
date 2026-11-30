import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * The browser always calls RELATIVE /api URLs.
 *
 * - Development (`npm run dev`) and local preview (`npm run preview`): Vite
 *   forwards /api to the backend below.
 * - Production (VM, Docker, Kubernetes, Hybrid): Nginx performs the same
 *   forwarding, so the built bundle never contains a backend host name.
 *
 * API_PROXY_TARGET is a development-only setting (not exposed to the browser).
 */
const apiTarget = process.env.API_PROXY_TARGET || 'http://localhost:3000';
const proxy = { '/api': { target: apiTarget } };

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy },
  preview: { port: 4173, proxy },
  build: { outDir: 'dist', sourcemap: false },
});

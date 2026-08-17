import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Stands in for the /api/opensky serverless function (api/opensky/[...path].js) so `vite`
// and `vite preview` hit the exact same path the deployed app does. Tiles are not proxied
// at all any more — the browser fetches them straight from the tile server.
//
// Shared by `server` and `preview`: without the preview entry, the built app has no
// /api/opensky route and every flight lookup 404s.
const proxy = {
  '/api/opensky': {
    target: 'https://opensky-network.org/api',
    changeOrigin: true,
    rewrite: path => path.replace(/^\/api\/opensky/, ''),
    secure: true,
  },
};

export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy },
  build: {
    chunkSizeWarningLimit: 3500,
    // No manualChunks: Leaflet and GSAP are reached through dynamic import() only, so
    // Rollup already splits them out. Forcing them into named chunks made the entry
    // chunk statically import the leaflet chunk (they share a CJS interop helper),
    // which pulled all ~150 KB of Leaflet back into the initial page load.
  },
});

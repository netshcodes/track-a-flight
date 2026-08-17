import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Shared by `vite` and `vite preview` — without the preview entry the built app has no
// /osm-tiles route and the map renders with no tiles at all.
const proxy = {
  '/opensky': {
    target: 'https://opensky-network.org/api',
    changeOrigin: true,
    rewrite: path => path.replace(/^\/opensky/, ''),
    secure: true,
  },
  // Proxy OSM tiles through localhost
  '/osm-tiles': {
    target: 'https://tile.openstreetmap.org',
    changeOrigin: true,
    rewrite: path => path.replace(/^\/osm-tiles/, ''),
    secure: false,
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

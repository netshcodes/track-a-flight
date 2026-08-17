import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// No proxy here any more. /api/flight/:number needs the RapidAPI key, which only exists
// server-side, so local development must run `vercel dev` (it serves api/ and loads .env)
// rather than plain `vite`. Map tiles are fetched straight from the tile server by the
// browser, so they never needed a proxy either.
export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 3500,
    // No manualChunks: Leaflet and GSAP are reached through dynamic import() only, so
    // Rollup already splits them out. Forcing them into named chunks made the entry
    // chunk statically import the leaflet chunk (they share a CJS interop helper),
    // which pulled all ~150 KB of Leaflet back into the initial page load.
  },
});

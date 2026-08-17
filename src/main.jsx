import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App.jsx';

// Nothing heavy runs at module scope: airport shards are fetched per lookup, and Leaflet
// (plus its stylesheet) and GSAP load on demand — see map/leafletLoader.js and
// animation/gsapLoader.js.

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

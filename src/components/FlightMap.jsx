import { forwardRef } from 'react';

/**
 * Host element for the Leaflet map.
 *
 * Two invariants live here, and both caused real bugs when they were violated:
 *
 * 1. The inner div's className is a CONSTANT. Leaflet adds .leaflet-container,
 *    .leaflet-grab and friends to its mount node imperatively; if React ever rewrites
 *    that node's className it wipes them, and every rule in leaflet.css scoped under
 *    .leaflet-container stops applying — tiles collapse to 0px wide and the map goes
 *    blank. So all dynamic classes go on the wrapper instead.
 *
 * 2. The wrapper is `isolate` (isolation: isolate). Leaflet's .leaflet-map-pane sits at
 *    z-index 400 and its controls at 1000; without a stacking context here those escape
 *    into the root and paint over the navbar and mobile sheet.
 *
 * Sizing lives in .map-tracked (see index.css) so the map clears the navbar and the
 * details sheet on mobile, and the details panel on desktop.
 */
const FlightMap = forwardRef(function FlightMap({ visible, fleet }, ref) {
  return (
    <div className={`absolute inset-0 isolate z-0 ${visible ? 'map-tracked' : 'invisible'} ${fleet ? 'map-fleet' : ''}`}>
      <div id="globe-container" ref={ref} className="w-full h-full" />
    </div>
  );
});

export default FlightMap;

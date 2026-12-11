/**
 * The whole search → schedule → tracked state machine, kept out of App so that App is
 * pure composition. Owns the flight data, the mode, and the imperative map calls that
 * have to be sequenced against React's renders.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animateToSearch, animateToTracked } from '../animation/transitions.js';
import { prefetchGsap } from '../animation/gsapLoader.js';
import { FLIGHTS } from '../constants/index.js';
import {
  clearMap, drawFleet, drawFlight, initMap, invalidateMapSize, prefetchMap,
} from '../map/mapController.js';
import { lookupFleet, lookupFlight } from '../services/flights.js';
import {
  applyInstance, buildScheduleInstances, flightRouteParam, normalizeFlight,
  parseRoute, pickDefaultInstance, routePath,
} from '../util/index.js';

export const MODE = { SEARCH: 'search', FLEET: 'fleet', TRACKED: 'tracked' };

// Every bundled flight, drawn together in the fleet view.
const FLEET_FLIGHTS = Object.values(FLIGHTS);
// The airports those flights touch: the live fleet asks each one for its FIDS.
const FLEET_AIRPORTS = [...new Set(
  FLEET_FLIGHTS.flatMap(f => [f.origin.code, f.destination.code]),
)];

export function useFlightTracker() {
  const [mode, setMode]                 = useState(MODE.SEARCH);
  const [flight, setFlight]             = useState(null);
  const [loading, setLoading]           = useState(false);
  const [error, setError]               = useState(null);
  const [scheduleData, setScheduleData] = useState(null); // { baseFlight, instances }
  const [selectedDayOffset, setSelectedDayOffset] = useState(null); // which pill is active
  const [source, setSource] = useState('live'); // 'live' hits the API, 'demo' uses FLIGHTS
  const [fleetTarget, setFleetTarget] = useState(null); // flight shown in the fleet picker
  const [fleetFlights, setFleetFlights] = useState(FLEET_FLIGHTS); // what the fleet map draws
  const [fleetLoading, setFleetLoading] = useState(false);

  const mapContainerRef = useRef(null);
  const searchingRef    = useRef(false);
  const prevModeRef     = useRef(MODE.SEARCH);
  const flightRef       = useRef(null);
  const lastQueryRef    = useRef('');
  const fleetFlightsRef = useRef(FLEET_FLIGHTS);

  // Actions write history; renders never do. Skipping when the path already matches
  // keeps browser back/forward (which changed the URL itself) from pushing duplicates.
  const navigate = useCallback((path) => {
    if (window.location.pathname === path) return;
    window.history.pushState({}, '', path);
  }, []);

  // Leaflet is only built when the user actually reaches the map (the chunk is prefetched
  // at search time, so it is already warm). initMap handles StrictMode's double-invoke via
  // its container identity check, so there is nothing to clean up here.
  useLayoutEffect(() => {
    const prev = prevModeRef.current;
    if (mode === prev) return;
    prevModeRef.current = mode;

    // Leaving the map is handled by the action that clears it (goBack)
    if (mode === MODE.SEARCH) return;

    const container = mapContainerRef.current;
    const enteringMap = prev === MODE.SEARCH;

    if (enteringMap && container) {
      initMap(container).then(() => {
        invalidateMapSize();
        // Not animated: the overlay is still covering the map at this point
        if (mode === MODE.FLEET) drawFleet(fleetFlightsRef.current, setFleetTarget);
        else drawFlight(flightRef.current, { animate: false });
      }).catch(e => console.error('initMap:', e));
      // Animate the overlay away; re-measure once layout has settled
      animateToTracked(() => setTimeout(invalidateMapSize, 50));
      return;
    }

    if (mode === MODE.FLEET) {
      // Back from a tracked flight: redraw whatever fleet is current
      drawFleet(fleetFlightsRef.current, setFleetTarget);
      return;
    }

    if (mode === MODE.TRACKED) {
      // Coming from the fleet picker: the map already exists, swap to the single route
      try { drawFlight(flightRef.current); } catch (e) { console.error(e); }
      animateToTracked(() => setTimeout(invalidateMapSize, 50));
    }
  }, [mode]);

  const showFlight = useCallback((next) => {
    flightRef.current = next;
    setFlight(next);
  }, []);

  /** Shared tail for both sources: open the map on a flight, or refresh it in place. */
  const openFlight = useCallback((flightData, alreadyTracking) => {
    const path = `/flight/${flightRouteParam(flightData.flightNumber)}`;

    if (alreadyTracking) {
      // Refreshing from the navbar — skip the schedule UI and update the map directly
      showFlight(flightData);
      try { drawFlight(flightData); } catch (e) { console.error(e); }
      navigate(path);
      return;
    }

    // Straight to the map — no picker screen. The strip along the bottom of the map is
    // where the user switches between yesterday / today / tomorrow.
    const instances = buildScheduleInstances(flightData);
    const opening   = pickDefaultInstance(instances);
    setScheduleData({ baseFlight: flightData, instances });
    setSelectedDayOffset(opening.dayOffset);
    showFlight(applyInstance(flightData, opening));
    setMode(MODE.TRACKED);
    navigate(path);
  }, [showFlight, navigate]);

  const trackFlight = useCallback(async (raw, alreadyTracking = false) => {
    if (searchingRef.current || !raw?.trim()) return;
    const query = raw.trim();
    lastQueryRef.current = query;

    // Demo mode never touches the network: resolve straight against the bundled set.
    if (source === 'demo') {
      setError(null);
      const key  = normalizeFlight(query);
      const demo = key ? FLIGHTS[key] : null;
      if (!demo) {
        setError({
          message: `"${query.toUpperCase()}" isn't in the demo set. Pick one of the demo flights.`,
          demo: false,
        });
        return;
      }
      openFlight(demo, alreadyTracking);
      return;
    }

    searchingRef.current = true;
    setLoading(true);
    setError(null);

    // The user just committed to a flight: warm the map + animation chunks while the
    // route request is in flight, so neither is on the critical path later.
    prefetchMap();
    prefetchGsap();

    // try/finally: the search lock and spinner must clear on every path, including an
    // unexpected throw while building the schedule.
    try {
      let flightData = null;
      let apiError   = null;
      try {
        flightData = await lookupFlight(query);
      } catch (err) {
        apiError = err?.message ?? 'Unknown error';
      }

      if (!flightData) {
        const key  = normalizeFlight(query);
        const demo = key ? FLIGHTS[key] : null;

        if (!demo) {
          setError({
            message: apiError
              ? `Could not track "${query.toUpperCase()}": ${apiError}`
              : `Flight "${query.toUpperCase()}" wasn't found. It may not be airborne right now.`,
            demo: false,
          });
          return;
        }

        flightData = demo;
        setError({
          message: apiError
            ? `Live data unavailable: ${apiError}\n\nShowing demo data for ${demo.flightNumber}.`
            : `Couldn't load live data. Showing demo data for ${demo.flightNumber}.`,
          demo: true,
        });
      }

      openFlight(flightData, alreadyTracking);
    } finally {
      setLoading(false);
      searchingRef.current = false;
    }
  }, [source, openFlight]);

  /** From the ScheduleStrip — already tracked, so just redraw. */
  const selectFromStrip = useCallback((instance) => {
    const base = scheduleData?.baseFlight ?? flightRef.current;
    if (!base) return;
    const next = applyInstance(base, instance);
    setSelectedDayOffset(instance.dayOffset);
    showFlight(next);
    try { drawFlight(next); } catch (e) { console.error(e); }
  }, [scheduleData, showFlight]);

  const goBack = useCallback(() => {
    navigate('/');
    clearMap();
    // Animate while the elements still exist, then unmount them by changing mode
    animateToSearch(() => {
      setScheduleData(null);
      setSelectedDayOffset(null);
      setFleetTarget(null);
      setMode(MODE.SEARCH);
      setFlight(null);
      flightRef.current = null;
    });
  }, [navigate]);

  /** Fetch real flights for the fleet's airports; falls back to the bundled set. */
  const loadLiveFleet = useCallback(async () => {
    setFleetLoading(true);
    try {
      const flights = await lookupFleet(FLEET_AIRPORTS);
      if (prevModeRef.current !== MODE.FLEET) return;
      const next = flights.length ? flights : FLEET_FLIGHTS;
      fleetFlightsRef.current = next;
      setFleetFlights(next);
      drawFleet(next, setFleetTarget);
      if (!flights.length) {
        setError({
          message: 'No live flights were listed right now. Showing the bundled flights.',
          demo: true,
        });
      }
    } catch (err) {
      if (prevModeRef.current !== MODE.FLEET) return;
      fleetFlightsRef.current = FLEET_FLIGHTS;
      setFleetFlights(FLEET_FLIGHTS);
      drawFleet(FLEET_FLIGHTS, setFleetTarget);
      setError({
        message: `Could not load live flights: ${err?.message ?? 'unknown error'}. Showing bundled flights.`,
        demo: true,
      });
    } finally {
      setFleetLoading(false);
    }
  }, []);

  /** Homepage → the map with every flight we can show drawn at once. */
  const openFleet = useCallback(() => {
    navigate('/allflights');
    prefetchMap();
    setFleetTarget(null);
    setScheduleData(null);
    setSelectedDayOffset(null);
    setFlight(null);
    flightRef.current = null;
    setMode(MODE.FLEET);

    if (source === 'demo') {
      fleetFlightsRef.current = FLEET_FLIGHTS;
      setFleetFlights(FLEET_FLIGHTS);
      setFleetLoading(false);
    } else {
      // Let the live list replace the bundled one instead of flashing demo data
      fleetFlightsRef.current = [];
      setFleetFlights([]);
      loadLiveFleet();
    }
  }, [navigate, source, loadLiveFleet]);

  const dismissFleetFlight = useCallback(() => setFleetTarget(null), []);

  /** Picker → full details. Live entries re-query by number for the complete record. */
  const viewFleetFlight = useCallback((f) => {
    setFleetTarget(null);
    if (source === 'demo') openFlight(f, false);
    else trackFlight(f.flightNumber);
  }, [source, openFlight, trackFlight]);

  const retry = useCallback(() => {
    setError(null);
    if (lastQueryRef.current) trackFlight(lastQueryRef.current);
  }, [trackFlight]);

  // Stable identities so the memoized components can actually skip re-renders
  const refreshFlight = useCallback(v => trackFlight(v, true), [trackFlight]);
  const dismissError  = useCallback(() => setError(null), []);
  const changeSource  = useCallback(next => setSource(next), []);

  // Landing URL: /allflights opens the fleet, /flight/UA1001 tracks that flight.
  useEffect(() => {
    const route = parseRoute(window.location.pathname);
    if (route.name === 'fleet') openFleet();
    else if (route.name === 'flight') trackFlight(route.number);
    // Mount only: later URL changes are covered by the popstate listener below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Browser back/forward: reconcile the UI with the URL that is already current.
  useEffect(() => {
    const onPop = () => {
      const route = parseRoute(window.location.pathname);
      const canonical = routePath(route);
      if (canonical !== window.location.pathname) {
        window.history.replaceState({}, '', canonical);
      }
      if (route.name === 'fleet') openFleet();
      else if (route.name === 'flight') trackFlight(route.number);
      else goBack();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [openFleet, trackFlight, goBack]);

  return {
    mode, flight, loading, error, scheduleData, selectedDayOffset, mapContainerRef,
    source, changeSource,
    fleetTarget, openFleet, viewFleetFlight, dismissFleetFlight, fleetFlights, fleetLoading,
    trackFlight, selectFromStrip,
    goBack, retry, refreshFlight, dismissError,
  };
}

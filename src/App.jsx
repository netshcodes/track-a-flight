import { MODE, useFlightTracker } from './hooks/useFlightTracker.js';
import DetailsPanel from './components/DetailsPanel.jsx';
import ErrorAlert from './components/ErrorAlert.jsx';
import FlightMap from './components/FlightMap.jsx';
import LiveMapBadge from './components/LiveMapBadge.jsx';
import MobileSheet from './components/MobileSheet.jsx';
import Navbar from './components/Navbar.jsx';
import ScheduleStrip from './components/ScheduleStrip.jsx';
import SearchOverlay from './components/SearchOverlay.jsx';

/** Composition only — all behaviour lives in useFlightTracker. */
export default function App() {
  const {
    mode, flight, loading, error, scheduleData, selectedDayOffset, mapContainerRef,
    source, changeSource,
    trackFlight, selectFromStrip,
    goBack, retry, refreshFlight, dismissError,
  } = useFlightTracker();

  const tracked  = mode === MODE.TRACKED;
  const showRoute = tracked && Boolean(flight);

  return (
    <div className="relative w-full h-full overflow-hidden bg-cream">

      <FlightMap ref={mapContainerRef} visible={tracked} />

      <SearchOverlay
        onTrack={trackFlight}
        loading={loading}
        hidden={tracked}
        source={source}
        onSourceChange={changeSource}
      />

      {tracked && (
        <Navbar
          flight={flight}
          onSearch={refreshFlight}
          onBack={goBack}
          loading={loading}
        />
      )}

      {tracked && <LiveMapBadge />}

      {tracked && scheduleData && (
        <ScheduleStrip
          instances={scheduleData.instances}
          onSelect={selectFromStrip}
          selectedDayOffset={selectedDayOffset}
        />
      )}

      {showRoute && <DetailsPanel flight={flight} onBack={goBack} />}
      {showRoute && <MobileSheet flight={flight} onDismiss={goBack} />}

      <ErrorAlert error={error} onRetry={retry} onDismiss={dismissError} />

    </div>
  );
}

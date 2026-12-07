import { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { toast } from 'sonner';
import { getTrip } from '@/service/TripStore';
import InfoSection from '../components/InfoSection';
import TripOverview from '../components/TripOverview';
import Hotels from '../components/Hotels';
import PlacesToVisit from '../components/PlacesToVisit';
import Footer from '../components/Footer';
import LiveEvents from '../components/LiveEvents';
import TransportComparison from '../components/TransportComparison';
import WeatherWidget from '../components/WeatherWidget';
import MapView from '../components/MapView';
import HotelComparison from '../components/HotelComparison';
import LiveTracking from '../components/LiveTracking';
import SmartTools from '../components/SmartTools';
import NeighborhoodDiscovery from '../components/NeighborhoodDiscovery';
import TravelGuide from '../components/TravelGuide';
import LetterFlightNav from '../components/LetterFlightNav';
import AmbientPattern from '@/components/motion/AmbientPattern';

const TRIP_SECTIONS = [
  { id: 'trip-overview', label: 'OVERVIEW' },
  { id: 'trip-itinerary', label: 'ITINERARY' },
  { id: 'trip-route', label: 'ROUTE VIEW' },
  { id: 'trip-transport', label: 'TRANSPORT' },
  { id: 'trip-weather', label: 'WEATHER' },
  { id: 'trip-stays', label: 'STAYS' },
  { id: 'trip-events', label: 'EVENTS' },
  { id: 'trip-explore', label: 'EXPLORE' },
  { id: 'trip-tracking', label: 'TRACKING' },
  { id: 'trip-guide', label: 'TRAVEL GUIDE' },
];

function Viewtrip() {
  const { tripId } = useParams();
  const [trip, setTrip] = useState(null);
  const [weather, setWeather] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setTrip(null);
    setWeather([]);
    setLoaded(false);
    if (!tripId) {
      setLoaded(true);
      return;
    }
    const saved = getTrip(tripId);
    if (saved) setTrip(saved);
    else toast('No trip found. This demo stores trips in this browser.');
    setLoaded(true);
  }, [tripId]);

  const onTripChange = useCallback((next) => {
    if (next) setTrip(next);
  }, []);
  const onWeather = useCallback((data) => setWeather(data || []), []);

  if (!trip) {
    return (
      <div className="view-shell">
        <AmbientPattern variant="planner" />
        {loaded ? (
          <div className="trip-state">
            <div className="section-kicker">TRIP UNAVAILABLE</div>
            <h1>We couldn’t find this trip</h1>
            <p>
              Trips are saved in the browser where they were created. Open your saved trips or
              start a new plan.
            </p>
            <div>
              <Link className="primary-btn" to="/my-trips">
                View my trips
              </Link>
              <Link className="secondary-btn" to="/create-trip">
                Plan a trip
              </Link>
            </div>
          </div>
        ) : (
          <div className="trip-state" role="status">
            Loading your trip…
          </div>
        )}
        <Footer />
      </div>
    );
  }

  return (
    <div className="view-shell">
      <AmbientPattern variant="planner" />
      <LetterFlightNav sections={TRIP_SECTIONS} />
      <div id="trip-overview">
        <InfoSection trip={trip} />
        <TripOverview trip={trip} />
      </div>
      <div id="trip-itinerary">
        <PlacesToVisit trip={trip} onTripChange={onTripChange} weather={weather} />
      </div>
      <div id="trip-route">
        <MapView trip={trip} onTripChange={onTripChange} />
      </div>
      <div id="trip-transport">
        <TransportComparison trip={trip} />
      </div>
      <div id="trip-weather">
        <WeatherWidget trip={trip} onWeather={onWeather} />
      </div>
      <div id="trip-stays">
        <HotelComparison trip={trip} />
        <Hotels trip={trip} />
      </div>
      <div id="trip-events">
        <LiveEvents trip={trip} />
      </div>
      <div id="trip-explore">
        <NeighborhoodDiscovery trip={trip} />
      </div>
      <div id="trip-tracking">
        <LiveTracking trip={trip} />
      </div>
      <div id="trip-guide">
        <SmartTools trip={trip} />
        <TravelGuide trip={trip} weather={weather} />
      </div>
      <Footer />
    </div>
  );
}

export default Viewtrip;

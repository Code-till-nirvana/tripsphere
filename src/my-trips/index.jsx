import '@/styles/app-routes.css';
import '@/styles/rebuild-routes.css';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckSquare,
  Compass,
  FileText,
  LayoutGrid,
  List,
  MapPin,
  Plus,
  Search,
  TicketCheck,
  Trash2,
  X,
} from 'lucide-react';
import { deleteTrip, deleteTrips, getTrips, updateTrip } from '@/service/TripStore';
import UserTripCardItem from './components/UserTripCardItem';
import FeaturedTripHero from './components/FeaturedTripHero';
import TripCalendarWidget from './components/TripCalendarWidget';
import TripRouteMapCard from './components/TripRouteMapCard';
import MyTripsDrawers from './components/MyTripsDrawers';
import { getTripStatus } from './components/tripCommandUtils';

const FILTER_TABS = [
  { id: 'all', label: 'All Trips' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'ongoing', label: 'Ongoing' },
  { id: 'completed', label: 'Completed' },
  { id: 'draft', label: 'Drafts' },
];

export default function MyTrips() {
  const navigate = useNavigate();
  const [userTrips, setUserTrips] = useState([]);
  const [featuredId, setFeaturedId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [viewMode, setViewMode] = useState('grid');
  const [selectionMode, setSelectionMode] = useState(false);
  const [selected, setSelected] = useState([]);
  const [activeTool, setActiveTool] = useState(null);

  const refresh = () => {
    const next = getTrips();
    setUserTrips(next);
    setFeaturedId((prev) => {
      if (prev && next.some((t) => t.id === prev)) return prev;
      // Default to upcoming trip first if available, else newest saved trip
      const upcoming = next.find((t) => getTripStatus(t) === 'upcoming');
      return upcoming?.id || next[0]?.id || null;
    });
  };

  useEffect(() => {
    refresh();
  }, []);

  const counts = useMemo(() => {
    const map = { all: userTrips.length, upcoming: 0, ongoing: 0, completed: 0, draft: 0 };
    userTrips.forEach((t) => {
      const s = getTripStatus(t);
      if (map[s] != null) map[s] += 1;
    });
    return map;
  }, [userTrips]);

  const filteredTrips = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return userTrips.filter((t) => {
      const status = getTripStatus(t);
      if (activeFilter !== 'all' && status !== activeFilter) return false;
      if (!q) return true;
      const originObj = t?.userSelection?.origin;
      const destObj = t?.userSelection?.location;
      const haystack = [
        typeof destObj === 'string' ? destObj : destObj?.label,
        destObj?.city,
        destObj?.admin1,
        destObj?.country,
        typeof originObj === 'string' ? originObj : originObj?.label,
        originObj?.city,
        originObj?.admin1,
        originObj?.country,
        t?.tripData?.destination,
        t?.tripData?.origin,
        t?.userSelection?.traveler,
        t?.userSelection?.startDate,
        t?.userSelection?.endDate,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [userTrips, activeFilter, searchQuery]);

  const hasSearchOrFilter = Boolean(searchQuery.trim()) || activeFilter !== 'all';
  const heroPool = hasSearchOrFilter ? filteredTrips : userTrips;

  const featuredIndex = useMemo(() => {
    if (!heroPool.length) return 0;
    const idx = heroPool.findIndex((t) => t.id === featuredId);
    return idx >= 0 ? idx : 0;
  }, [heroPool, featuredId]);

  const featuredTrip = heroPool[featuredIndex] || null;

  const handlePrevFeatured = () => {
    if (heroPool.length < 2) return;
    const nextIdx = (featuredIndex - 1 + heroPool.length) % heroPool.length;
    setFeaturedId(heroPool[nextIdx].id);
  };

  const handleNextFeatured = () => {
    if (heroPool.length < 2) return;
    const nextIdx = (featuredIndex + 1) % heroPool.length;
    setFeaturedId(heroPool[nextIdx].id);
  };

  const handleUpdateStage = (tripId, stageIdx) => {
    const target = userTrips.find((t) => t.id === tripId);
    if (!target) return;
    updateTrip(tripId, {
      commandCenter: {
        ...(target.commandCenter || {}),
        stageOverride: stageIdx,
      },
    });
    refresh();
  };

  const handlePatchTrip = (tripId, patch) => {
    updateTrip(tripId, patch);
    refresh();
  };

  const toggleSelect = (id) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const deleteOne = (trip) => {
    const city = trip?.userSelection?.location?.label?.split(',')[0] || 'this trip';
    if (window.confirm(`Delete the ${city} trip?\n\nThis saved trip will be removed from My Trips.`)) {
      deleteTrip(trip.id);
      setSelected((s) => s.filter((id) => id !== trip.id));
      refresh();
    }
  };

  const deleteSelected = () => {
    if (!selected.length) return;
    if (
      window.confirm(
        `Delete ${selected.length} selected trip${selected.length > 1 ? 's' : ''}?\n\nThis cannot be undone.`,
      )
    ) {
      deleteTrips(selected);
      setSelected([]);
      setSelectionMode(false);
      refresh();
    }
  };

  const cancelSelection = () => {
    setSelected([]);
    setSelectionMode(false);
  };

  return (
    <div className="ts-cmd-page">
      <div className="ts-cmd-shell">
        {/* Top Command Header & Actions Toolbar */}
        <header className="ts-cmd-header">
          <div className="ts-cmd-title-group">
            <span className="ts-cmd-title-bar" aria-hidden="true" />
            <div>
              <h1>My Trips</h1>
              <p>Your saved trips, itineraries and travel history in one place.</p>
            </div>
          </div>

          <div className="ts-cmd-toolbar">
            <div className="ts-cmd-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search destination or origin..."
                aria-label="Search saved trips"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="ts-cmd-search-clear"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="ts-cmd-view-toggle" role="group" aria-label="View layout">
              <button
                type="button"
                className={viewMode === 'grid' ? 'is-active' : ''}
                onClick={() => setViewMode('grid')}
                aria-label="Grid view"
              >
                <LayoutGrid size={15} />
              </button>
              <button
                type="button"
                className={viewMode === 'list' ? 'is-active' : ''}
                onClick={() => setViewMode('list')}
                aria-label="List view"
              >
                <List size={15} />
              </button>
            </div>

            {userTrips.length > 0 && !selectionMode && (
              <button
                type="button"
                className="ts-cmd-manage-btn"
                onClick={() => setSelectionMode(true)}
              >
                <CheckSquare size={15} aria-hidden="true" /> Manage
              </button>
            )}

            {selectionMode && (
              <div className="ts-cmd-bulk-bar">
                <span className="tabular-nums">{selected.length} selected</span>
                <button type="button" className="ts-cmd-manage-btn" onClick={cancelSelection}>
                  <X size={14} /> Cancel
                </button>
                <button
                  type="button"
                  className="ts-cmd-delete-bulk"
                  disabled={!selected.length}
                  onClick={deleteSelected}
                >
                  <Trash2 size={14} /> Delete
                </button>
              </div>
            )}

            <button
              type="button"
              className="ts-cmd-create-btn"
              onClick={() => navigate('/create-trip')}
            >
              <Plus size={16} aria-hidden="true" /> Create New Trip
            </button>
          </div>
        </header>

        {userTrips.length ? (
          <>
            {/* A + B. Featured Trip Card & Interactive Progress Tracker */}
            {featuredTrip && (
              <>
                <FeaturedTripHero
                  trip={featuredTrip}
                  totalTrips={heroPool.length}
                  currentIndex={featuredIndex}
                  onPrev={handlePrevFeatured}
                  onNext={handleNextFeatured}
                  onUpdateStage={handleUpdateStage}
                  onOpenTool={setActiveTool}
                />

                {/* C. Quick Actions Bar */}
                <section className="ts-cmd-quick-bar" aria-label="Trip quick actions">
                  <Link to={`/view-trip/${featuredTrip?.id}`} className="ts-cmd-quick-action">
                    <MapPin size={16} aria-hidden="true" />
                    <div>
                      <strong>View Itinerary</strong>
                      <span>Day-by-day route &amp; activities</span>
                    </div>
                  </Link>
                  <button
                    type="button"
                    className="ts-cmd-quick-action"
                    onClick={() => setActiveTool('bookings')}
                  >
                    <TicketCheck size={16} aria-hidden="true" />
                    <div>
                      <strong>My Bookings</strong>
                      <span>Transport PNR &amp; hotel vouchers</span>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="ts-cmd-quick-action"
                    onClick={() => setActiveTool('documents')}
                  >
                    <FileText size={16} aria-hidden="true" />
                    <div>
                      <strong>Travel Documents</strong>
                      <span>IDs, passes &amp; offline checklist</span>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="ts-cmd-quick-action"
                    onClick={() => setActiveTool('alerts')}
                  >
                    <Bell size={16} aria-hidden="true" />
                    <div>
                      <strong>Trip Alerts</strong>
                      <span>Weather &amp; departure reminders</span>
                    </div>
                  </button>
                </section>

                {/* D + E. Two-Column Interactive Workspace: Calendar & Route Map */}
                <section className="ts-cmd-two-col">
                  <TripCalendarWidget trips={userTrips} featuredTrip={featuredTrip} />
                  <TripRouteMapCard trip={featuredTrip} />
                </section>
              </>
            )}

            {/* F. All Trips Collection with Filter Tabs */}
            <section className="ts-cmd-collection" aria-label="Saved trips collection">
              <div className="ts-cmd-filter-row" role="tablist" aria-label="Filter trips by status">
                {FILTER_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeFilter === tab.id}
                    className={`ts-cmd-filter-pill ${activeFilter === tab.id ? 'is-active' : ''}`}
                    onClick={() => setActiveFilter(tab.id)}
                  >
                    <span>{tab.label}</span>
                    <span className="tabular-nums">({counts[tab.id]})</span>
                  </button>
                ))}
              </div>

              {filteredTrips.length ? (
                <div className={`ts-cmd-cards ${viewMode === 'list' ? 'is-list' : 'is-grid'}`}>
                  {filteredTrips.map((trip) => (
                    <UserTripCardItem
                      key={trip.id}
                      trip={trip}
                      viewMode={viewMode}
                      isFeatured={trip.id === featuredTrip?.id}
                      selectionMode={selectionMode}
                      selected={selected.includes(trip.id)}
                      onToggleSelect={toggleSelect}
                      onDelete={deleteOne}
                      onFeature={setFeaturedId}
                    />
                  ))}
                </div>
              ) : (
                <div className="ts-cmd-filter-empty">
                  <p>No trips match your current filter or search query.</p>
                  <button
                    type="button"
                    className="ts-cmd-manage-btn"
                    onClick={() => {
                      setActiveFilter('all');
                      setSearchQuery('');
                    }}
                  >
                    Clear filters
                  </button>
                </div>
              )}
            </section>
          </>
        ) : (
          <div className="ts-cmd-empty-state">
            <div className="ts-cmd-empty-icon" aria-hidden="true">
              <Compass size={32} />
            </div>
            <h2>Your Travel Command Centre is ready</h2>
            <p>
              Plan your first trip to unlock calendar scheduling,
              booking tracking, and interactive route maps.
            </p>
            <button
              type="button"
              className="ts-cmd-create-btn"
              onClick={() => navigate('/create-trip')}
            >
              <Plus size={16} aria-hidden="true" /> Plan Your First Trip
            </button>
          </div>
        )}
      </div>

      {/* Drawers for Bookings, Documents, and Alerts */}
      <MyTripsDrawers
        activeTool={activeTool}
        trip={featuredTrip}
        onClose={() => setActiveTool(null)}
        onPatchTrip={handlePatchTrip}
      />
    </div>
  );
}

import { Input } from '@/components/ui/input';
import { SelectTravelList } from '@/constants/options';
import { useEffect, useMemo, useRef, useState } from 'react';
import GoogleAddressAutocomplete from '@/components/custom/GoogleAddressAutocomplete';
import AmbientPattern from '@/components/motion/AmbientPattern';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { generateWithGemini } from '@/service/AIModel';
import { buildLocalTrip } from '@/service/TripBuilder';
import { saveTrip } from '@/service/TripStore';
import { AiOutlineLoading3Quarters } from 'react-icons/ai';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  ChevronRight,
  Compass,
  Home,
  Landmark,
  MapPinned,
  MoonStar,
  Mountain,
  ShoppingBag,
  Sparkles,
  Trees,
  User,
  Users,
  Utensils,
} from 'lucide-react';

const interests = [
  { label: 'Food', Icon: Utensils },
  { label: 'Nature', Icon: Trees },
  { label: 'History', Icon: Landmark },
  { label: 'Adventure', Icon: Mountain },
  { label: 'Nightlife', Icon: MoonStar },
  { label: 'Shopping', Icon: ShoppingBag },
];

const travellerIcon = (id) => {
  if (id === 1) return User;
  if (id === 2) return Users;
  if (id === 3) return Home;
  return Compass;
};

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const addTripDays = (date, days) => {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'Set start date';
  const d = new Date(`${date}T12:00:00`);
  if (Number.isNaN(d.getTime())) return 'Set start date';
  const safeDays = Math.max(1, Math.min(14, Number(days) || 1));
  d.setDate(d.getDate() + (safeDays - 1));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const clean = (v) => String(v || '').replace(/[^a-zA-Z\s–-]/g, '').trim();

export default function CreateTrip() {
  const routeLocation = useLocation();
  const navigate = useNavigate();

  const prefillOrigin = routeLocation.state?.prefillOrigin || null;
  const prefillDest = routeLocation.state?.prefillDestination || null;
  const appliedPrefillRef = useRef(false);

  const [place, setPlace] = useState(prefillDest);
  const [origin, setOrigin] = useState(prefillOrigin);
  const [formData, setFormData] = useState(() => ({
    startDate: todayLocal(),
    noOfDays: prefillDest ? '5' : '',
    ...(prefillOrigin ? { origin: prefillOrigin } : {}),
    ...(prefillDest ? { location: prefillDest } : {}),
  }));
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (appliedPrefillRef.current || (!prefillOrigin && !prefillDest)) return;
    appliedPrefillRef.current = true;
    if (prefillOrigin) setOrigin(prefillOrigin);
    if (prefillDest) setPlace(prefillDest);
    setFormData((prev) => ({
      ...prev,
      ...(prefillOrigin ? { origin: prefillOrigin } : {}),
      ...(prefillDest ? { location: prefillDest, noOfDays: prev.noOfDays || '5' } : {}),
    }));
  }, [prefillOrigin, prefillDest]);

  const handleInputChange = (name, value) =>
    setFormData((prev) => ({ ...prev, [name]: value }));

  const destination =
    formData.location?.city || formData.location?.label?.split(',')[0] || 'Your destination';

  const summary = useMemo(
    () => ({
      origin: formData.origin?.city || formData.origin?.label?.split(',')[0] || 'Starting point',
      days: formData.noOfDays || '—',
      traveler: formData.traveler || '—',
    }),
    [formData]
  );

  const activeStep = useMemo(() => {
    if ((formData.interests || []).length > 0) return 3;
    if (formData.traveler) return 2;
    return 1;
  }, [formData.interests, formData.traveler]);

  const onGenerateTrip = async () => {
    if (
      !formData.origin ||
      !formData.location ||
      !formData.startDate ||
      !formData.noOfDays ||
      !formData.traveler
    ) {
      toast('Add your starting point, destination, start date, trip length and travellers.');
      return;
    }

    const parsedDate = new Date(`${formData.startDate}T12:00:00`);
    if (Number.isNaN(parsedDate.getTime()) || formData.startDate < todayLocal()) {
      toast('Choose today or a future start date.');
      return;
    }

    const daysNum = Number(formData.noOfDays);
    if (!Number.isInteger(daysNum) || daysNum < 1 || daysNum > 14) {
      toast('Choose a whole number of days between 1 and 14.');
      return;
    }

    setLoading(true);
    try {
      const prompt = `Create concise practical travel tips for a trip from ${formData.origin?.label} to ${formData.location?.label} for ${daysNum} days, for ${formData.traveler}. Interests: ${(formData.interests || []).join(', ')}. Return JSON only with a tips array.`;
      const [ai, parsed] = await Promise.all([
        generateWithGemini(prompt).catch(() => null),
        buildLocalTrip({
          location: formData.location,
          days: daysNum,
          origin: formData.origin,
          traveler: formData.traveler,
          interests: formData.interests,
        }),
      ]);
      if (ai?.tips?.length) parsed.tips = ai.tips;
      const docId = Date.now().toString();
      saveTrip({
        userSelection: { ...formData, noOfDays: String(daysNum) },
        tripData: parsed,
        userEmail: 'local@tripsphere.app',
        id: docId,
        createdAt: new Date().toISOString(),
      });
      toast('Your TripSphere itinerary is ready.');
      navigate(`/view-trip/${docId}`);
    } catch (error) {
      console.error(error);
      toast('We could not create this trip right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="planner-page ts-planner-page">
      <AmbientPattern variant="planner" />
      <div className="planner-shell" style={{ position: 'relative', zIndex: 1 }}>
        <div className="planner-topline">
          <div>
            <h1>Build your trip with intention.</h1>
            <p>
              Set the essentials. TripSphere turns them into a practical day-by-day plan with
              routes, weather, transport comparison, event discovery, and local recommendations.
            </p>
          </div>
          <div className="planner-stepper" aria-label={`Step ${activeStep} of 3`}>
            <span className={activeStep >= 1 ? 'active' : ''}>01</span>
            <i />
            <span className={activeStep >= 2 ? 'active' : ''}>02</span>
            <i />
            <span className={activeStep >= 3 ? 'active' : ''}>03</span>
            <small>Plan · Explore · Travel</small>
          </div>
        </div>

        <div className="planner-layout">
          <main className="planner-form-card">
            <div className="form-section">
              <div className="form-section-head">
                <span>01</span>
                <div>
                  <h2>Route &amp; dates</h2>
                  <p>Where are you starting, where are you going, and when?</p>
                </div>
              </div>
              <div className="planner-grid">
                <div>
                  <label className="field-label" htmlFor="trip-origin-input">
                    Starting point
                  </label>
                  <GoogleAddressAutocomplete
                    inputId="trip-origin-input"
                    value={origin}
                    placeholder="Search a city or starting point"
                    onChange={(v) => {
                      setOrigin(v);
                      handleInputChange('origin', v);
                    }}
                  />
                  <p className="helper">
                    Used for flights, rail, road routes, and international leg checks.
                  </p>
                </div>
                <div>
                  <label className="field-label" htmlFor="trip-destination-input">
                    Destination
                  </label>
                  <GoogleAddressAutocomplete
                    inputId="trip-destination-input"
                    value={place}
                    placeholder="Search your destination"
                    onChange={(v) => {
                      setPlace(v);
                      handleInputChange('location', v);
                    }}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="trip-start-date">
                    Start date
                  </label>
                  <div className="input-with-icon">
                    <CalendarDays size={16} aria-hidden="true" />
                    <Input
                      id="trip-start-date"
                      type="date"
                      min={todayLocal()}
                      value={formData.startDate || ''}
                      onChange={(e) => handleInputChange('startDate', e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <label className="field-label" htmlFor="trip-days-input">
                    Trip length
                  </label>
                  <div className="days-input">
                    <Input
                      id="trip-days-input"
                      placeholder="5"
                      type="number"
                      min="1"
                      max="14"
                      step="1"
                      value={formData.noOfDays || ''}
                      onChange={(e) => handleInputChange('noOfDays', e.target.value)}
                    />
                    <span>days</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="form-section">
              <div className="form-section-head">
                <span>02</span>
                <div>
                  <h2>Travellers</h2>
                  <p>Shape the pace, transit options, and stays around your group.</p>
                </div>
              </div>
              <div className="choice-grid planner-choice-grid">
                {SelectTravelList.map((item) => {
                  const Icon = travellerIcon(item.id);
                  const active = formData.traveler === item.people;
                  return (
                    <button
                      type="button"
                      key={item.id}
                      aria-pressed={active}
                      onClick={() => handleInputChange('traveler', item.people)}
                      className={`choice-card ${active ? 'active' : ''}`}
                      data-cursor="Select"
                    >
                      <div className="choice-top">
                        <span className="choice-icon" aria-hidden="true">
                          <Icon size={17} />
                        </span>
                        <span className="choice-index">0{item.id}</span>
                      </div>
                      <b>{clean(item.title)}</b>
                      <small>{item.desc}</small>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="form-section last">
              <div className="form-section-head">
                <span>03</span>
                <div>
                  <h2>Interests</h2>
                  <p>Select anything you want the itinerary to lean toward.</p>
                </div>
              </div>
              <div className="interest-row planner-interests">
                {interests.map(({ label, Icon }) => {
                  const active = (formData.interests || []).includes(label);
                  return (
                    <button
                      type="button"
                      key={label}
                      aria-pressed={active}
                      onClick={() =>
                        handleInputChange(
                          'interests',
                          active
                            ? (formData.interests || []).filter((x) => x !== label)
                            : [...(formData.interests || []), label]
                        )
                      }
                      className={`interest-chip ${active ? 'active' : ''}`}
                    >
                      <Icon size={14} aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="planner-submit">
              <div>
                <b>Ready to build?</b>
                <span>
                  Day-by-day stops, transport comparison, weather, and route tools generate inside
                  your trip.
                </span>
              </div>
              <Button type="button" className="generate-btn" disabled={loading} onClick={onGenerateTrip}>
                {loading ? (
                  <>
                    <AiOutlineLoading3Quarters className="animate-spin" aria-hidden="true" /> Building plan
                  </>
                ) : (
                  <>
                    Generate itinerary <ChevronRight size={17} aria-hidden="true" />
                  </>
                )}
              </Button>
            </div>
          </main>

          <aside className="planner-summary">
            <div className="summary-top">
              <span>TRIP BRIEF</span>
              <MapPinned size={18} aria-hidden="true" />
            </div>
            <h3>{destination}</h3>
            <p>{formData.location?.label || 'Choose a destination to begin.'}</p>
            <div className="summary-route">
              <div>
                <small>FROM</small>
                <b>{summary.origin}</b>
              </div>
              <ChevronRight size={15} aria-hidden="true" />
              <div>
                <small>TO</small>
                <b>{destination}</b>
              </div>
            </div>
            <div className="summary-grid">
              <div>
                <small>TRAVEL DATES</small>
                <b className="tabular-nums">
                  {formData.startDate || 'Not set'} –{' '}
                  {formData.startDate
                    ? addTripDays(formData.startDate, formData.noOfDays)
                    : 'Set start date'}
                </b>
              </div>
              <div>
                <small>DURATION</small>
                <b className="tabular-nums">
                  {summary.days}
                  {summary.days !== '—' ? ' days' : ''}
                </b>
              </div>
              <div>
                <small>TRAVELLERS</small>
                <b>{summary.traveler}</b>
              </div>
            </div>
            <div className="summary-note">
              <Sparkles size={15} aria-hidden="true" />
              <div>
                <b>What you&apos;ll get</b>
                <span>
                  Non-repeating day-by-day places, flights &amp; rail availability, local discovery,
                  weather warnings, and live GPS route tracking.
                </span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

/* eslint-disable react/prop-types */
import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { buildHotelComparisons } from '@/service/TravelApi';
import { buildHotelProviderLinks } from '@/service/HotelLinks';

export default function HotelComparison({ trip }) {
  const destination = trip?.userSelection?.location?.label || '';
  const hotels = useMemo(
    () => buildHotelComparisons(trip?.tripData?.hotel_options || []),
    [trip]
  );
  const [chosen, setChosen] = useState(null);

  useEffect(() => {
    if (!chosen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setChosen(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chosen]);

  if (!hotels.length) return null;

  const chosenLinks = chosen ? buildHotelProviderLinks(chosen, destination, trip) : null;

  return (
    <div className="section-block">
      <div className="section-title">
        <div>
          <h2>Compare places to stay</h2>
          <span>
            Preview stay options across Booking.com, Trivago, and Kayak before confirming with the
            provider.
          </span>
        </div>
      </div>

      <div className="hotel-comparison">
        {hotels.map((h, i) => (
          <div className="compare-card ts-compare-card" key={i}>
            <h3>{h.name}</h3>
            <small>{h.address}</small>
            {h.sources.map((s) => (
              <div className="compare-source" key={s.name}>
                <span>{s.name}</span>
                <b>{s.price}</b>
              </div>
            ))}
            <div className="best-rate">Best estimated rate: {h.bestRate}</div>
            <button
              type="button"
              className="small-btn dark-btn"
              style={{ marginTop: 10 }}
              onClick={() => setChosen(h)}
              data-cursor="Preview"
            >
              Preview stay &amp; compare
            </button>
          </div>
        ))}
      </div>

      {chosen && chosenLinks && (
        <div
          className="booking-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="compare-stay-modal-title"
          data-lenis-prevent
          onClick={() => setChosen(null)}
        >
          <div className="modal-card ts-hotel-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ts-hotel-modal-head">
              <div>
                <small>STAY COMPARISON PREVIEW</small>
                <h2 id="compare-stay-modal-title">{chosen.name}</h2>
                <p>{chosen.address}</p>
              </div>
              <button
                type="button"
                className="close-btn"
                aria-label="Close comparison preview"
                onClick={() => setChosen(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="ts-hotel-modal-meta">
              <span>
                {chosenLinks.checkin && chosenLinks.checkout
                  ? `${chosenLinks.checkin} → ${chosenLinks.checkout}`
                  : 'Flexible dates'}
              </span>
              <span>{chosenLinks.guests} travellers</span>
              <b>Best est. {chosen.bestRate}</b>
            </div>

            <div className="ts-hotel-redirect-list">
              <a
                className="ts-provider-redirect"
                href={chosenLinks.bookingUrl}
                target="_blank"
                rel="noreferrer"
              >
                <div>
                  <b>Open in Booking.com</b>
                  <small>Live room availability &amp; cancellation options</small>
                </div>
                <ExternalLink size={16} aria-hidden="true" />
              </a>
              <a
                className="ts-provider-redirect"
                href={chosenLinks.trivagoUrl}
                target="_blank"
                rel="noreferrer"
              >
                <div>
                  <b>Open in Trivago</b>
                  <small>Compare deals across booking sites</small>
                </div>
                <ExternalLink size={16} aria-hidden="true" />
              </a>
              <a
                className="ts-provider-redirect"
                href={chosenLinks.kayakUrl}
                target="_blank"
                rel="noreferrer"
              >
                <div>
                  <b>Open in Kayak</b>
                  <small>Full rate breakdown for your trip window</small>
                </div>
                <ExternalLink size={16} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

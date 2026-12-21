/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react';
import { CalendarDays, ExternalLink, MapPin, Sparkles, Star, Users, X } from 'lucide-react';
import { getPlaceImageWithNearbyRecord } from '@/service/ImageService';
import { buildHotelProviderLinks } from '@/service/HotelLinks';
import { selectIllustrativeVisual } from '@/service/IllustrativeFallback';
import SkeletonImage from '@/components/custom/SkeletonImage';

export default function HotelCardItem({ hotel, destination, trip }) {
  const [photo, setPhoto] = useState(null);
  const [photoLoading, setPhotoLoading] = useState(() =>
    Boolean(
      hotel?.name &&
        !(
          hotel?.image_url &&
          hotel?.image_attribution?.sourceUrl &&
          hotel?.image_attribution?.license?.name
        ),
    ),
  );
  const [candidateIdx, setCandidateIdx] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    if (!previewOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setPreviewOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewOpen]);

  const hotelName = hotel?.name;
  const hotelAddress = hotel?.address;
  const hotelImageUrl = hotel?.image_url;
  const hotelImageAttribution = hotel?.image_attribution;
  const hotelId = hotel?.id;
  const tripId = trip?.id;
  const hotelLatitude = Number(hotel?.lat);
  const hotelLongitude = Number(hotel?.lon);

  useEffect(() => {
    let active = true;
    const hasSaved =
      hotelImageUrl &&
      hotelImageAttribution?.sourceUrl &&
      hotelImageAttribution?.license?.name;
    setPhotoLoading(Boolean(hotelName && !hasSaved));
    (async () => {
      try {
        const saved = hasSaved
          ? { url: hotelImageUrl, ...hotelImageAttribution }
          : null;
        if (saved) {
          if (active) {
            setPhoto(saved);
            setCandidateIdx(0);
          }
          return;
        }
        if (active) {
          setPhoto(null);
          setCandidateIdx(0);
        }
        if (!hotelName) return;
        const coordinates =
          Number.isFinite(hotelLatitude) && Number.isFinite(hotelLongitude)
            ? { lat: hotelLatitude, lng: hotelLongitude }
            : null;
        const img = await getPlaceImageWithNearbyRecord(
          hotelName,
          destination,
          hotelAddress,
          'hotel',
          coordinates,
          `hotel-${tripId}-${hotelId || hotelName}-${hotelAddress}`
        );
        if (active) {
          setPhoto(img);
          setCandidateIdx(0);
        }
      } catch {
        if (active) setPhoto(null);
      } finally {
        if (active) setPhotoLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [
    hotelName,
    hotelAddress,
    destination,
    hotelImageUrl,
    hotelImageAttribution,
    hotelLatitude,
    hotelLongitude,
    tripId,
    hotelId,
  ]);

  const activeCandidate = photo?.candidates?.[candidateIdx];
  const imgSrc = activeCandidate?.url || (candidateIdx === 0 ? photo?.url : '');
  const imgSourceUrl = activeCandidate?.sourceUrl || photo?.sourceUrl;
  const illustrative = selectIllustrativeVisual({
    name: hotelName,
    category: 'hotel',
    details: hotelAddress,
    kind: 'hotel',
  });
  const handleImgError = () => {
    const nextIdx = (photo?.candidates || []).findIndex(
      (candidate, idx) => idx > candidateIdx && candidate?.url && candidate.url !== imgSrc,
    );
    if (nextIdx >= 0) {
      setCandidateIdx(nextIdx);
    } else {
      setPhoto(null);
    }
  };

  const links = buildHotelProviderLinks(hotel, destination, trip);

  const modalId = `hotel-modal-${String(hotelId || hotelName || 'stay').replace(/[^a-z0-9_-]/gi, '-')}`;
  return (
    <>
      <article className="hotel-card ts-hotel-card">
        <a
          href={links.mapUrl}
          target="_blank"
          rel="noreferrer"
          className="hotel-card-photo-link"
          aria-label={`View ${hotel?.name} on Google Maps`}
        >
          <SkeletonImage
            src={imgSrc}
            fallbackSrc={illustrative.src}
            resolving={photoLoading}
            variant="card"
            alt={`${hotel?.name} photo`}
            fallbackAlt={`Illustrative AI artwork representing ${hotel?.name || 'hotel'}`}
            width={480}
            height={320}
            loading="lazy"
            decoding="async"
            onError={handleImgError}
          />
        </a>
        {!photoLoading &&
          (imgSrc ? (
            <div className="place-image-attribution">
              <a href={imgSourceUrl} target="_blank" rel="noreferrer">
                Photo: {photo.creator || 'Wikimedia Commons'} · {photo.license?.name || 'Source'}
              </a>
            </div>
          ) : (
            <div className="place-image-attribution is-illustrative">
              <span><Sparkles size={10} aria-hidden="true" /> {illustrative.label}</span>
            </div>
          ))}
        <div className="hotel-card-body">
          <h3>{hotel?.name}</h3>
          <p>
            <MapPin size={12} aria-hidden="true" /> {hotel?.address || destination}
          </p>
          <div className="hotel-meta">
            {hotel?.price && <span>₹ {hotel.price}</span>}
            {hotel?.rating && (
              <span>
                <Star size={12} aria-hidden="true" /> {hotel.rating}
              </span>
            )}
          </div>
          <div className="ts-hotel-actions">
            <button
              type="button"
              className="ts-btn-primary ts-hotel-preview-btn"
              onClick={() => setPreviewOpen(true)}
              data-cursor="Preview"
            >
              Preview stay &amp; book
            </button>
            <div className="hotel-link-row ts-provider-pills">
              <a className="hotel-link secondary" href={links.bookingUrl} target="_blank" rel="noreferrer">
                Booking.com <ExternalLink size={11} aria-hidden="true" />
              </a>
              <a className="hotel-link secondary" href={links.trivagoUrl} target="_blank" rel="noreferrer">
                Trivago <ExternalLink size={11} aria-hidden="true" />
              </a>
              <a className="hotel-link secondary" href={links.kayakUrl} target="_blank" rel="noreferrer">
                Kayak <ExternalLink size={11} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </article>

      {previewOpen && (
        <div
          className="booking-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby={modalId}
          data-lenis-prevent
          onClick={() => setPreviewOpen(false)}
        >
          <div className="modal-card ts-hotel-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ts-hotel-modal-head">
              <div>
                <small>STAY PREVIEW · VERIFY DATES &amp; REDIRECT</small>
                <h2 id={modalId}>{hotel?.name}</h2>
                <p>{hotel?.address || destination}</p>
              </div>
              <button
                type="button"
                className="close-btn"
                aria-label="Close stay preview"
                onClick={() => setPreviewOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            {imgSrc && (
              <div className="ts-hotel-modal-hero">
                <SkeletonImage
                  src={imgSrc}
                  fallbackSrc={illustrative.src}
                  alt={`${hotel?.name} preview`}
                  fallbackAlt={`Illustrative AI artwork representing ${hotel?.name || 'hotel'}`}
                  loading="eager"
                  onError={handleImgError}
                />
              </div>
            )}

            <div className="ts-hotel-modal-meta">
              <span>
                <CalendarDays size={14} aria-hidden="true" />{' '}
                {links.checkin && links.checkout
                  ? `${links.checkin} to ${links.checkout}`
                  : 'Flexible dates'}
              </span>
              <span>
                <Users size={14} aria-hidden="true" /> {links.guests}{' '}
                {links.guests === 1 ? 'guest' : 'guests'}
              </span>
              {hotel?.price && <b>Est. {hotel.price}</b>}
            </div>

            <div className="ts-hotel-redirect-list">
              <a
                className="ts-provider-redirect"
                href={links.bookingUrl}
                target="_blank"
                rel="noreferrer"
              >
                <div>
                  <b>Continue on Booking.com</b>
                  <small>Pre-filled destination, check-in/out dates &amp; guests</small>
                </div>
                <ExternalLink size={16} aria-hidden="true" />
              </a>
              <a
                className="ts-provider-redirect"
                href={links.trivagoUrl}
                target="_blank"
                rel="noreferrer"
              >
                <div>
                  <b>Compare on Trivago</b>
                  <small>Scan partner nightly rates for {hotel?.name}</small>
                </div>
                <ExternalLink size={16} aria-hidden="true" />
              </a>
              <a
                className="ts-provider-redirect"
                href={links.kayakUrl}
                target="_blank"
                rel="noreferrer"
              >
                <div>
                  <b>Search on Kayak</b>
                  <small>View hotel deals for {(destination || '').split(',')[0] || 'your destination'}</small>
                </div>
                <ExternalLink size={16} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

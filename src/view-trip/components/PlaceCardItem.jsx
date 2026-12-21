/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react';
import { Clock3, ExternalLink, MapPin, Star, Globe, Sparkles } from 'lucide-react';
import { getPlaceImageWithNearbyRecord } from '@/service/ImageService';
import { selectIllustrativeVisual } from '@/service/IllustrativeFallback';
import SkeletonImage from '@/components/custom/SkeletonImage';

function storedImage(imageUrl, attribution) {
  if (imageUrl && attribution?.sourceUrl && attribution?.license?.name) {
    return { url: imageUrl, ...attribution };
  }
  return null;
}
function placeCoordinates(value) {
  if (typeof value === 'string') {
    const [lat, lng] = value.split(',').map(Number);
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  }
  if (value && Number.isFinite(Number(value.lat)) && Number.isFinite(Number(value.lng))) return { lat: Number(value.lat), lng: Number(value.lng) };
  return null;
}

export default function PlaceCardItem({ place, destination, imageRequestId = '' }) {
  const placeName = place?.place;
  const placeCategory = place?.category;
  const placeDetails = place?.details;
  const placeImageUrl = place?.image_url;
  const placeImageAttribution = place?.image_attribution;
  const coordinates = placeCoordinates(place?.geo_coordinates);
  const coordinateLat = coordinates?.lat;
  const coordinateLng = coordinates?.lng;
  const [photo, setPhoto] = useState(() => storedImage(placeImageUrl, placeImageAttribution));
  const [photoLoading, setPhotoLoading] = useState(() => !storedImage(placeImageUrl, placeImageAttribution) && Boolean(placeName));
  const [candidateIdx, setCandidateIdx] = useState(0);
  useEffect(() => {
    let active = true;
    const saved = storedImage(placeImageUrl, placeImageAttribution);
    setPhoto(saved);
    setCandidateIdx(0);
    if (saved || !placeName) {
      setPhotoLoading(false);
      return () => { active = false; };
    }
    setPhotoLoading(true);
    getPlaceImageWithNearbyRecord(placeName, destination, placeDetails, 'attraction', Number.isFinite(coordinateLat) && Number.isFinite(coordinateLng) ? { lat: coordinateLat, lng: coordinateLng } : null, imageRequestId || `place-${placeName}-${destination}`)
      .then((image) => { if (active) { setPhoto(image); setCandidateIdx(0); } })
      .catch(() => { if (active) setPhoto(null); })
      .finally(() => { if (active) setPhotoLoading(false); });
    return () => { active = false; };
  }, [placeName, placeCategory, placeDetails, placeImageUrl, placeImageAttribution, destination, coordinateLat, coordinateLng, imageRequestId]);

  const activeCandidate = photo?.candidates?.[candidateIdx];
  const imgSrc = activeCandidate?.url || (candidateIdx === 0 ? photo?.url : '');
  const imgSourceUrl = activeCandidate?.sourceUrl || photo?.sourceUrl;
  const illustrative = selectIllustrativeVisual({
    name: placeName,
    category: placeCategory,
    details: placeDetails,
    kind: 'attraction',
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

  const url = place?.map_url || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place?.place || '')}`;
  return <article className="place-card">
    <div className="place-image-frame"><a href={url} target="_blank" rel="noreferrer" className="place-image-link">
      <SkeletonImage
        src={imgSrc}
        fallbackSrc={illustrative.src}
        resolving={photoLoading}
        variant="card"
        alt={`${place?.place || 'Place'} photo`}
        fallbackAlt={`Illustrative AI artwork for ${place?.place || 'attraction'}`}
        width={480}
        height={320}
        loading="lazy"
        decoding="async"
        onError={handleImgError}
      />
      <span className="image-link-badge"><MapPin size={11} /> Maps</span>
    </a>
    {!photoLoading && (imgSrc ? (
      <div className="place-image-attribution"><a href={imgSourceUrl} target="_blank" rel="noreferrer">Photo: {photo.creator || 'Wikimedia Commons'} · {photo.license?.name || 'Source'}</a></div>
    ) : (
      <div className="place-image-attribution is-illustrative"><span><Sparkles size={10} aria-hidden="true" /> {illustrative.label}</span></div>
    ))}</div>
    <div className="place-card-body"><span className="place-category">{place?.category || 'Experience'}</span><h3>{place?.place}</h3><p>{place?.details}</p><div className="place-meta"><span><Clock3 size={12} /> {place?.travel_time || 'Nearby'}</span><span><Star size={12} /> {place?.rating || '—'}</span></div><div className="place-bottom"><a href={url} target="_blank" rel="noreferrer"><MapPin size={13} /> Open map</a>{place?.website ? <a href={place.website} target="_blank" rel="noreferrer"><Globe size={13} /> Website</a> : <ExternalLink size={14} />}</div></div>
  </article>;
}


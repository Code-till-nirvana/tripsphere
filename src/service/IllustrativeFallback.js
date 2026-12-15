const ILLUSTRATIONS = {
  waterfront: {
    src: '/illustrations/waterfront.webp',
    label: 'AI Illustration · Representative waterfront artwork (not a venue photo)',
  },
  heritage: {
    src: '/illustrations/heritage.webp',
    label: 'AI Illustration · Representative landmark artwork (not a venue photo)',
  },
  dining: {
    src: '/illustrations/dining.webp',
    label: 'AI Illustration · Representative dining artwork (not a venue photo)',
  },
  festival: {
    src: '/illustrations/festival.webp',
    label: 'AI Illustration · Representative cultural event artwork (not an event photo)',
  },
  expo: {
    src: '/illustrations/expo.webp',
    label: 'AI Illustration · Representative exhibition artwork (not an event photo)',
  },
  stay: {
    src: '/illustrations/stay.webp',
    label: 'AI Illustration · Representative stay artwork (not a hotel photo)',
  },
};

export function selectIllustrativeVisual({ name = '', category = '', details = '', kind = 'attraction' } = {}) {
  const text = `${name} ${category} ${details}`.toLowerCase();
  if (kind === 'hotel' || /\b(hotel|resort|inn|lodge|hostel|residency|guest house|villa|suites)\b/.test(text)) {
    return ILLUSTRATIONS.stay;
  }
  if (/\b(waterfront|promenade|river|lake|ghat|beach|harbour|canal|marine drive|sunset point)\b/.test(text)) {
    return ILLUSTRATIONS.waterfront;
  }
  if (/\b(food|dining|restaurant|cafe|bistro|bakery|cuisine|street|tea|chai|market|bazaar|sweet)\b/.test(text)) {
    return ILLUSTRATIONS.dining;
  }
  if (kind === 'event' && /\b(expo|exhibition|summit|conference|trade|fair|workshop|business|tech|book fair)\b/.test(text)) {
    return ILLUSTRATIONS.expo;
  }
  if (kind === 'event' || /\b(festival|lohri|sankranti|christmas|music|concert|dance|comedy|theatre|parade|show)\b/.test(text)) {
    return ILLUSTRATIONS.festival;
  }
  return ILLUSTRATIONS.heritage;
}

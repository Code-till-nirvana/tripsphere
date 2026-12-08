// Verified, safe, diverse destination recommendations per major city.
// Used alongside live Gemini AI & OpenStreetMap discovery so days never stack 3 museums/3 parks
// and unsafe/non-tourist areas are never surfaced.

const CITY_CURATED_BANK = {
  jaipur: {
    itinerary: [
      { name: 'Amber Fort (Amer)', category: 'Heritage Fort', slotBucket: 'heritage', lat: 26.9855, lon: 75.8513 },
      { name: 'Central Park Jaipur', category: 'Park & Garden', slotBucket: 'nature', lat: 26.9026, lon: 75.8069 },
      { name: 'Johari Bazaar', category: 'Traditional Market', slotBucket: 'market', lat: 26.9196, lon: 75.8266 },
      { name: 'Hawa Mahal', category: 'Royal Palace', slotBucket: 'heritage', lat: 26.9239, lon: 75.8267 },
      { name: 'Nahargarh Fort Sunset Point', category: 'Hilltop Viewpoint', slotBucket: 'scenic', lat: 26.9373, lon: 75.8155 },
      { name: 'Masala Chowk Courtyard', category: 'Regional Food', slotBucket: 'dining', lat: 26.9116, lon: 75.8185 },
      { name: 'Albert Hall Museum', category: 'Museum', slotBucket: 'museum', lat: 26.9116, lon: 75.8195 },
      { name: 'Jal Mahal Promenade', category: 'Lakeside Walk', slotBucket: 'nature', lat: 26.953, lon: 75.8461 },
      { name: 'Bapu Bazaar', category: 'Handicraft Market', slotBucket: 'market', lat: 26.9175, lon: 75.8211 },
    ],
    food: [
      { name: 'Laxmi Misthan Bhandar (LMB)', category: 'Rajasthani Dining', lat: 26.9206, lon: 75.8266 },
      { name: 'Rawat Mishtan Bhandar', category: 'Kachori & Sweets', lat: 26.9201, lon: 75.7995 },
      { name: 'Suvarna Mahal at Rambagh', category: 'Heritage Fine Dining', lat: 26.8982, lon: 75.8082 },
      { name: 'Peacock Rooftop Restaurant', category: 'Rooftop Indian', lat: 26.9172, lon: 75.8031 },
    ],
    cafes: [
      { name: 'Tapri Central', category: 'Tea & Rooftop Cafe', lat: 26.9056, lon: 75.8047 },
      { name: 'Anokhi Cafe', category: 'Organic Cafe', lat: 26.9073, lon: 75.8054 },
      { name: 'Bar Palladio Garden', category: 'Courtyard Lounge', lat: 26.9008, lon: 75.8126 },
      { name: 'Half Light Coffee Roasters', category: 'Specialty Coffee', lat: 26.9089, lon: 75.7996 },
    ],
    parks: [
      { name: 'Central Park Jaipur', category: 'Urban Park', lat: 26.9026, lon: 75.8069 },
      { name: 'Smriti Van Biodiversity Forest', category: 'Nature Reserve', lat: 26.8548, lon: 75.8168 },
      { name: 'Kanak Vrindavan Garden', category: 'Terraced Garden', lat: 26.9609, lon: 75.8435 },
      { name: 'Sisodia Rani Bagh', category: 'Royal Gardens', lat: 26.8891, lon: 75.8626 },
    ],
    shopping: [
      { name: 'Johari Bazaar', category: 'Jewelry & Textiles', lat: 26.9196, lon: 75.8266 },
      { name: 'Bapu Bazaar', category: 'Mojris & Block Prints', lat: 26.9175, lon: 75.8211 },
      { name: 'Tripolia Bazaar', category: 'Lac Bangles & Brass', lat: 26.924, lon: 75.8214 },
      { name: 'Nehru Bazaar', category: 'Traditional Crafts', lat: 26.9197, lon: 75.8185 },
    ],
  },
  delhi: {
    itinerary: [
      { name: 'Humayun’s Tomb', category: 'UNESCO Monument', slotBucket: 'heritage', lat: 28.5933, lon: 77.2507 },
      { name: 'Lodhi Garden', category: 'Heritage Park', slotBucket: 'nature', lat: 28.5931, lon: 77.2197 },
      { name: 'Dilli Haat INA', category: 'Artisan & Food Bazaar', slotBucket: 'market', lat: 28.5733, lon: 77.2074 },
      { name: 'Qutub Minar Complex', category: 'Historic Complex', slotBucket: 'heritage', lat: 28.5245, lon: 77.1855 },
      { name: 'Sunder Nursery', category: 'Botanical Garden', slotBucket: 'nature', lat: 28.5955, lon: 77.2454 },
      { name: 'Connaught Place & Janpath', category: 'Shopping Promenade', slotBucket: 'market', lat: 28.6315, lon: 77.2167 },
      { name: 'National Museum New Delhi', category: 'Museum', slotBucket: 'museum', lat: 28.6117, lon: 77.2195 },
      { name: 'India Gate & Kartavya Path', category: 'Landmark Promenade', slotBucket: 'scenic', lat: 28.6129, lon: 77.2295 },
      { name: 'Khan Market', category: 'Dining & Bookshops', slotBucket: 'dining', lat: 28.6001, lon: 77.227 },
    ],
    food: [
      { name: 'Karim’s Jama Masjid', category: 'Mughlai Heritage', lat: 28.6494, lon: 77.2337 },
      { name: 'Saravana Bhavan Connaught Place', category: 'South Indian', lat: 28.6311, lon: 77.2161 },
      { name: 'Andhra Bhavan Canteen', category: 'Regional Thali', lat: 28.6163, lon: 77.2192 },
      { name: 'Sagar Ratna Defence Colony', category: 'Vegetarian Dining', lat: 28.5734, lon: 77.2314 },
    ],
    cafes: [
      { name: 'Triveni Tea Terrace', category: 'Garden Cafe', lat: 28.6274, lon: 77.2323 },
      { name: 'Blue Tokai Khan Market', category: 'Specialty Coffee', lat: 28.6003, lon: 77.2272 },
      { name: 'Perch Wine & Coffee Bar', category: 'Artisan Cafe', lat: 28.6002, lon: 77.2269 },
      { name: 'Ama Cafe Majnu Ka Tilla', category: 'Bakery & Cafe', lat: 28.7024, lon: 77.2279 },
    ],
    parks: [
      { name: 'Lodhi Garden', category: 'Historic Park', lat: 28.5931, lon: 77.2197 },
      { name: 'Sunder Nursery', category: 'Botanical Garden', lat: 28.5955, lon: 77.2454 },
      { name: 'Deer Park Hauz Khas', category: 'Urban Forest', lat: 28.5553, lon: 77.1965 },
      { name: 'Nehru Park Chanakyapuri', category: 'Lawn & Walking Park', lat: 28.5906, lon: 77.1939 },
    ],
    shopping: [
      { name: 'Dilli Haat INA', category: 'Crafts Bazaar', lat: 28.5733, lon: 77.2074 },
      { name: 'Khan Market', category: 'Boutiques & Books', lat: 28.6001, lon: 77.227 },
      { name: 'Janpath Market', category: 'Street Shopping', lat: 28.6276, lon: 77.2194 },
      { name: 'Select CITYWALK Saket', category: 'Modern Retail', lat: 28.5285, lon: 77.2191 },
    ],
  },
  tokyo: {
    itinerary: [
      { name: 'Senso-ji Temple & Nakamise-dori', category: 'Historic Shrine', slotBucket: 'heritage', lat: 35.7148, lon: 139.7967 },
      { name: 'Ueno Onshi Park', category: 'City Park', slotBucket: 'nature', lat: 35.714, lon: 139.7741 },
      { name: 'Ameyoko Market Street', category: 'Local Market', slotBucket: 'market', lat: 35.7106, lon: 139.7746 },
      { name: 'Meiji Jingu Shrine', category: 'Shinto Shrine', slotBucket: 'heritage', lat: 35.6764, lon: 139.6993 },
      { name: 'Yoyogi Park & Harajuku', category: 'Park & District', slotBucket: 'nature', lat: 35.6717, lon: 139.6949 },
      { name: 'Shibuya Sky Observation Deck', category: 'City Viewpoint', slotBucket: 'scenic', lat: 35.6584, lon: 139.7022 },
      { name: 'Tokyo National Museum', category: 'Museum', slotBucket: 'museum', lat: 35.7188, lon: 139.7765 },
      { name: 'Tsukiji Outer Market', category: 'Culinary Market', slotBucket: 'dining', lat: 35.6655, lon: 139.7707 },
      { name: 'Odaiba Seaside Promenade', category: 'Bay Waterfront', slotBucket: 'scenic', lat: 35.6298, lon: 139.7753 },
    ],
    food: [
      { name: 'Tsukiji Outer Market Stalls', category: 'Street Food', lat: 35.6655, lon: 139.7707 },
      { name: 'Omoide Yokocho Shinjuku', category: 'Traditional Izakaya', lat: 35.693, lon: 139.6996 },
      { name: 'T’s TanTan Tokyo Station', category: 'Vegan Ramen', lat: 35.6812, lon: 139.7671 },
      { name: 'Ichiran Shibuya', category: 'Classic Ramen', lat: 35.6611, lon: 139.7011 },
    ],
    cafes: [
      { name: 'Blue Bottle Coffee Kiyosumi', category: 'Roastery Cafe', lat: 35.6787, lon: 139.8003 },
      { name: 'Koffee Mameya Omotesando', category: 'Specialty Coffee', lat: 35.6673, lon: 139.711 },
      { name: 'Streamer Coffee Shibuya', category: 'Espresso Bar', lat: 35.6619, lon: 139.7042 },
      { name: 'Suzukien Asakusa', category: 'Matcha Gelato Cafe', lat: 35.7158, lon: 139.7963 },
    ],
    parks: [
      { name: 'Shinjuku Gyoen National Garden', category: 'National Garden', lat: 35.6852, lon: 139.71 },
      { name: 'Yoyogi Park', category: 'Urban Forest', lat: 35.6717, lon: 139.6949 },
      { name: 'Hamarikyu Gardens', category: 'Edo Waterfront Garden', lat: 35.6599, lon: 139.7634 },
      { name: 'Inokashira Park', category: 'Lakeside Park', lat: 35.6998, lon: 139.5747 },
    ],
    shopping: [
      { name: 'Ginza Six & Chuo-dori', category: 'Department & Design', lat: 35.6696, lon: 139.764 },
      { name: 'Nakamise Shopping Street', category: 'Traditional Crafts', lat: 35.7116, lon: 139.7964 },
      { name: 'Cat Street Harajuku', category: 'Independent Boutiques', lat: 35.6669, lon: 139.7062 },
      { name: 'Kappabashi Kitchen Town', category: 'Culinary & Ceramics', lat: 35.7145, lon: 139.7888 },
    ],
  },
};

export function findCuratedCityBank(cityName = '') {
  const lower = String(cityName || '').toLowerCase();
  if (/\bjaipur\b/.test(lower)) return CITY_CURATED_BANK.jaipur;
  if (/\b(delhi|new delhi)\b/.test(lower)) return CITY_CURATED_BANK.delhi;
  if (/\btokyo\b/.test(lower)) return CITY_CURATED_BANK.tokyo;
  return null;
}

export function getCuratedExploreList(cityName, query) {
  const bank = findCuratedCityBank(cityName);
  if (!bank) return [];
  const raw =
    query === 'attractions'
      ? bank.itinerary.filter((p) => p.slotBucket !== 'dining' && p.slotBucket !== 'nature')
      : bank[query] || [];
  return raw.map((item, idx) => ({
    id: `curated-${query}-${idx}-${item.name.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
    name: item.name,
    address: cityName,
    lat: item.lat,
    lon: item.lon,
    category: item.category,
    rating: null,
    uri: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.name} ${cityName}`)}`,
  }));
}

# Smart Travel Comparison setup

TripSphere can calculate an OSRM road route without provider credentials. Bus inventory, fuel prices, exact toll charges, and flight fares are intentionally reported as unavailable until an authorized provider is configured. The UI never fills those gaps with sample prices.

## Local development

1. Copy `.env.example` to `.env` and keep the file out of version control.
2. Run `npm install` and `npm run dev`.
3. Configure the optional server variables below in `.env` for the providers you have access to.

## Provider variables

| Variables | Purpose | Expected data |
| --- | --- | --- |
| `RAILRADAR_API_KEY` | Date-filtered schedule and station search through RailRadar | `api.trains.js` normalizes scheduled trains; its API does not supply fares or seat availability. |
| `ETRAVELSMART_API_BASE_URL`, `ETRAVELSMART_USERNAME`, `ETRAVELSMART_PASSWORD` | Partner bus inventory using the eTravelSmart Digest-auth API | Partner credentials and an allow-listed server IP are required. Bus fares/seat counts are shown only if returned. |
| `FUEL_PRICE_API_URL`, optional `FUEL_PRICE_API_KEY` | Server-side fuel/energy price lookup by origin city | JSON with `city`, `source`, `updatedAt`, and `prices` values for `petrol`, `diesel`, `cng`, and/or `electricity`; each price has `amount` and `unit`. |
| `TOLL_PRICE_API_URL`, optional `TOLL_PRICE_API_KEY` | Server-side toll quote for route coordinates and vehicle class | Accepts POST JSON `{ coordinates, vehicleType }`; returns `plazas`, `total`, `complete`, `source`, and `updatedAt`. Missing rates must remain null and `complete:false`. |
| `FLIGHT_SEARCH_API_URL`, optional `FLIGHT_SEARCH_API_KEY` | Server-side flight search for the route and dates | JSON with `flights` entries containing `id`, `airline`, `flightNumber`, times, `durationMinutes`, `stops`, `price`, `baggage`, and `bookingUrl`. |

All provider keys and partner credentials are read only by Netlify Functions. Never prefix them with `VITE_`; Vite exposes `VITE_` variables in the browser bundle. On Netlify, set each variable in the site environment settings and scope it to Deploy Previews/functions as appropriate. Do not add credentials to `netlify.toml` or commit them.

If no live flight provider is configured, users can open Google Flights for the exact route/date. If bus inventory is unavailable, users can open RedBus. Train schedules can fall back to the existing timetable sources; these are labeled unverified, and booking/fare links remain external. External results are not counted in TripSphere's price rankings.

## Cost and ranking rules

- Fuel defaults are editable assumptions: petrol 15 km/l, diesel 18 km/l, CNG 22 km/kg, and electric 15 kWh/100 km.
- A manual energy price is explicitly an estimate and is excluded from verified fare rankings.
- Fuel prices are cached in the browser for 15 minutes only when a provider marks them available.
- Toll cost is included only when the provider marks the full route coverage complete and returns charges for every toll plaza.
- Each leg is searched for its own date, direction, route, and station. Round-trip modes may differ.
- Fastest can use returned scheduled segment times. Cheapest and best value require multiple complete prices; unavailable price or toll fields are never treated as zero.
- Map tiles are provided by OpenStreetMap and route geometry by OSRM. Respect their public-service usage policies.

## Deploy preview

Open a draft pull request against `main` to trigger the Netlify Deploy Preview. Preview access follows the site's existing team SSO policy. Verify provider function configuration in the Deploy Preview context; no production deployment is needed for review.


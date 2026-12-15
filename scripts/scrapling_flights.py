"""
Live flight scraper powered by Scrapling (https://github.com/D4Vinci/Scrapling).
Fetches public Google Flights search results using browser-impersonated TLS
headers without bypassing CAPTCHAs or anti-bot walls.
"""
import argparse
import json
import logging
import re
import sys
from urllib.parse import quote_plus

logging.getLogger("scrapling").setLevel(logging.ERROR)
from scrapling.fetchers import Fetcher


def pad2(val):
    try:
        return f"{int(val):02d}"
    except (TypeError, ValueError):
        return "00"


def format_time(arr):
    if not isinstance(arr, list) or len(arr) < 2:
        return ""
    return f"{pad2(arr[0])}:{pad2(arr[1])}"


def parse_ds1(html, from_code, to_code, date):
    match = re.search(
        r"AF_initDataCallback\(\{key:\s*'ds:1',[\s\S]*?data:([\s\S]*?),\s*sideChannel:",
        html,
    )
    if not match:
        return []
    parsed = json.loads(match.group(1))
    best = parsed[2][0] if len(parsed) > 2 and isinstance(parsed[2], list) and isinstance(parsed[2][0], list) else []
    other = parsed[3][0] if len(parsed) > 3 and isinstance(parsed[3], list) and isinstance(parsed[3][0], list) else []
    items = list(best) + list(other)

    flights = []
    seen = set()
    for idx, entry in enumerate(items):
        if not isinstance(entry, list) or not entry:
            continue
        flight = entry[0]
        if not isinstance(flight, list):
            continue
        segs = flight[2] if len(flight) > 2 and isinstance(flight[2], list) else []
        layovers = flight[13] if len(flight) > 13 and isinstance(flight[13], list) else []
        airline = str(
            (flight[1][0] if len(flight) > 1 and isinstance(flight[1], list) and flight[1] else "")
            or (segs[0][22][3] if segs and len(segs[0]) > 22 and isinstance(segs[0][22], list) and len(segs[0][22]) > 3 else "")
            or "Airline"
        ).strip()

        nums = []
        for s in segs:
            if isinstance(s, list) and len(s) > 22 and isinstance(s[22], list) and len(s[22]) > 1:
                if s[22][0] and s[22][1]:
                    nums.append(f"{s[22][0]}-{s[22][1]}")
        flight_numbers = " · ".join(nums)

        dep_airport = str((flight[3] if len(flight) > 3 else "") or (segs[0][3] if segs and len(segs[0]) > 3 else "") or from_code).strip()
        arr_airport = str((flight[6] if len(flight) > 6 else "") or (segs[-1][6] if segs and len(segs[-1]) > 6 else "") or to_code).strip()
        dep_name = str(segs[0][4] if segs and len(segs[0]) > 4 else "").strip()
        arr_name = str(segs[-1][5] if segs and len(segs[-1]) > 5 else "").strip()
        departure = format_time(flight[5] if len(flight) > 5 else None)
        arrival = format_time(flight[8] if len(flight) > 8 else None)
        duration_minutes = int(flight[9]) if len(flight) > 9 and isinstance(flight[9], (int, float)) else None
        stops = max(0, len(segs) - 1)
        via = ", ".join(str(l[1]) for l in layovers if isinstance(l, list) and len(l) > 1 and l[1])
        aircraft = str(segs[0][17] if segs and len(segs[0]) > 17 else "").strip()

        raw_price = None
        if len(entry) > 1 and isinstance(entry[1], list) and entry[1] and isinstance(entry[1][0], list) and len(entry[1][0]) > 1:
            raw_price = entry[1][0][1]
        price = float(raw_price) if isinstance(raw_price, (int, float)) and raw_price > 0 else None

        dedupe = f"{flight_numbers}-{departure}-{arr_airport}-{price}"
        if dedupe in seen:
            continue
        seen.add(dedupe)

        flights.append({
            "id": f"scrapling-{flight_numbers or airline}-{departure}-{idx}",
            "airline": airline,
            "flightNumber": flight_numbers,
            "departure": departure,
            "arrival": arrival,
            "departureAirport": dep_airport,
            "arrivalAirport": arr_airport,
            "departureAirportName": dep_name,
            "arrivalAirportName": arr_name,
            "durationMinutes": duration_minutes,
            "stops": stops,
            "via": via,
            "aircraft": aircraft,
            "price": price,
            "baggage": "Check airline cabin/check-in baggage rules",
        })
    return flights


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--origin", required=True)
    parser.add_argument("--destination", required=True)
    parser.add_argument("--date", required=True)
    args = parser.parse_args()

    q = f"Flights to {args.destination} from {args.origin} on {args.date} oneway"
    url = f"https://www.google.com/travel/flights?q={quote_plus(q)}&curr=INR&hl=en"
    try:
        page = Fetcher.get(url, stealthy_headers=True, timeout=14)
        html = page.html_content if hasattr(page, "html_content") else str(page.body, "utf-8", errors="ignore")
        flights = parse_ds1(html, args.origin, args.destination, args.date)
        print(json.dumps({"available": len(flights) > 0, "flights": flights, "source": "Scrapling (Google Flights)"}))
    except Exception as exc:
        print(json.dumps({"available": False, "flights": [], "error": str(exc)}))
        sys.exit(0)


if __name__ == "__main__":
    main()

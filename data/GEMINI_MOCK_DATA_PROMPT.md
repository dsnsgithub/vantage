# Prompt for Gemini: Generate mock real-estate data (paste in browser)

Copy the block below into Gemini (e.g. gemini.google.com). Replace `LATITUDE` and `LONGITUDE` with your center point (e.g. Irvine: 33.68, -117.79). Ask for JSON only; then merge the outputs into `data/properties.json`, `data/comparable-sales.json`, and the amenities array in `lib/tools/get-amenities.ts` (IRVINE_MOCK_AMENITIES) as needed.

---

You are a data generator for a real estate app in Irvine, CA. I will give you a center point (latitude, longitude). Generate **valid JSON only**, no markdown fences or commentary.

**Center point:** latitude = LATITUDE, longitude = LONGITUDE

Output three JSON arrays in this exact order. Use only the keys listed; values must be realistic for Irvine/Orange County.

---

**1) Properties** — array of listing objects. Generate 12–20 properties within roughly 2–3 km of the center. Use unique `id`: "prop-101", "prop-102", … (continue from your existing IDs if you have them).

```json
[
  {
    "id": "prop-101",
    "address": "Full street address, Irvine, CA 926XX",
    "lat": 33.xxxxx,
    "lng": -117.xxxxx,
    "price": 600000,
    "beds": 3,
    "baths": 2,
    "sqft": 1800,
    "year_built": 1995,
    "property_type": "single_family",
    "hoa_monthly": 0,
    "description": "One short sentence about the home and area."
  }
]
```

- `property_type` must be one of: "single_family", "condo", "townhouse".
- `lat`/`lng` must be near the center; vary by ~0.01–0.03 in each direction.
- Prices: roughly $500k–$2M; sqft and beds/baths should match.

---

**2) Comparable sales** — array of recent sales near the same area. Generate 15–25. No `id` field.

```json
[
  {
    "address": "Full street address, Irvine, CA 926XX",
    "lat": 33.xxxxx,
    "lng": -117.xxxxx,
    "sold_price": 850000,
    "sold_date": "2025-06-15",
    "sqft": 2100,
    "beds": 3,
    "baths": 2
  }
]
```

- `sold_date`: ISO date string, e.g. "2025-06-15", within the last 12 months.
- Keep lat/lng near the same center.

---

**3) Amenities** — array of nearby POIs for the mock amenities list. Generate 20–35. We will compute distance_meters at runtime, so only include: type, name, lat, lng.

```json
[
  { "type": "school", "name": "Example Elementary School", "lat": 33.xxxxx, "lng": -117.xxxxx },
  { "type": "park", "name": "Example Community Park", "lat": 33.xxxxx, "lng": -117.xxxxx }
]
```

- `type` must be one of: school, library, park, garden, playground, bus_stop, bus_station, train_station, supermarket, restaurant, cafe, hospital, clinic, pharmacy, kindergarten, childcare, bicycle_rental, bicycle_shop, fitness_centre, sports_centre, marketplace, fast_food.
- Use plausible Irvine/OC names (e.g. "Woodbridge High School", "Trader Joe's — Culver").
- Spread lat/lng around the center so they sit near the new properties.

---

Reply with only the three JSON arrays, in order: first the properties array, then the comparable sales array, then the amenities array. No other text or markdown.

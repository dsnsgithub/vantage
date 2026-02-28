# Phase 1 — Person B (Map + Visualization)

**Branch:** `phase-1/person-b`
**Role:** Create all three mock datasets that the entire app depends on.
**Time budget:** ~3 hours

Read `AGENTS.md` at the project root before starting. Follow all coding conventions listed there.

---

## Pre-flight

```bash
git checkout -b phase-1/person-b
```

Create the `data/` directory if it doesn't exist:
```bash
mkdir -p data
```

---

## Task 1: Create `data/properties.json`

Generate **40 realistic mock property listings** in Irvine, CA. Use an LLM to help generate these, but verify the coordinates are real Irvine locations.

Each entry must conform to the `Property` interface from `AGENTS.md`:

```typescript
interface Property {
  id: string;
  address: string;
  lat: number;
  lng: number;
  price: number;
  beds: number;
  baths: number;
  sqft: number;
  year_built: number;
  property_type: "single_family" | "condo" | "townhouse";
  hoa_monthly: number;
  description: string;
}
```

### Requirements:

- **`id`**: Use short unique strings like `"prop-001"` through `"prop-040"`.
- **`address`**: Use realistic Irvine street names. Real streets include: Alton Pkwy, Irvine Center Dr, Trabuco Rd, Sand Canyon Ave, Jeffrey Rd, Culver Dr, Barranca Pkwy, University Dr, Jamboree Rd, Von Karman Ave, Michelson Dr, Main St, Yale Ave, Harvard Ave, Turtle Rock Dr, Shady Canyon Dr, Portola Pkwy, Spectrum Center Dr. Use plausible house numbers.
- **`lat`/`lng`**: Must be within Irvine city bounds. Irvine roughly spans:
  - Latitude: 33.62 to 33.75
  - Longitude: -117.88 to -117.68
  - Spread the properties across different Irvine neighborhoods: Woodbridge, Turtle Rock, University Park, Northwood, Portola Springs, Quail Hill, Stonegate, Cypress Village, Great Park, Spectrum.
- **`price`**: Range from $550,000 to $2,500,000. Distribution should be realistic: most in the $700k-$1.2M range, a few budget condos, a few luxury homes.
- **`beds`**: 1-5. Condos lean 1-2, townhouses 2-3, single family 3-5.
- **`baths`**: 1-4. Roughly correlated with beds.
- **`sqft`**: 600-4000. Correlated with property type and beds.
- **`year_built`**: 1970-2024. Irvine had major development waves in the 1970s, 1990s, and 2010s.
- **`property_type`**: Mix of all three. Roughly 50% single_family, 30% condo, 20% townhouse.
- **`hoa_monthly`**: $0 for some single_family, $150-$600 for condos/townhouses, $50-$200 for single_family in HOA communities.
- **`description`**: 1-2 sentence natural descriptions. Mention neighborhood, notable features, nearby landmarks. Do NOT include scores or ratings — the agent computes those live.

### Example entry:

```json
{
  "id": "prop-001",
  "address": "42 Dovecreek, Irvine, CA 92620",
  "lat": 33.7291,
  "lng": -117.7741,
  "price": 875000,
  "beds": 3,
  "baths": 2,
  "sqft": 1650,
  "year_built": 1998,
  "property_type": "single_family",
  "hoa_monthly": 95,
  "description": "Well-maintained Northwood home on a quiet cul-de-sac. Walking distance to Northwood Elementary and community pool."
}
```

The file should be a JSON array: `[ {...}, {...}, ... ]`

**Files touched:** `data/properties.json`

---

## Task 2: Create `data/comparable-sales.json`

Generate **100 mock comparable sales** (recently sold properties in Irvine). These are used by the `get_valuation` tool to assess whether a listing is fairly priced.

Each entry must conform to the `ComparableSale` interface:

```typescript
interface ComparableSale {
  address: string;
  lat: number;
  lng: number;
  sold_price: number;
  sold_date: string; // ISO date
  sqft: number;
  beds: number;
  baths: number;
}
```

### Requirements:

- **`address`**: Realistic Irvine addresses. Can overlap neighborhoods with the properties file but should be different specific addresses.
- **`lat`/`lng`**: Within Irvine bounds (same as above). Spread across the city so every property in `properties.json` has at least 3-5 comps within 1 mile.
- **`sold_price`**: Range $450,000 to $2,800,000. Should generally align with the price range in properties.json but can extend slightly.
- **`sold_date`**: ISO date strings within the last 12 months (`"2025-03-15"` through `"2026-02-20"`).
- **`sqft`**: 500-4500. Correlated with sold_price.
- **`beds`**: 1-5.
- **`baths`**: 1-4.

### Spatial distribution:

Make sure comps cluster near the property neighborhoods. For each major neighborhood (Woodbridge, Turtle Rock, Northwood, etc.), include at least 8-10 comps. This ensures the valuation tool has meaningful data for any property.

The file should be a JSON array: `[ {...}, {...}, ... ]`

**Files touched:** `data/comparable-sales.json`

---

## Task 3: Create `data/crime-stats.json`

Create **15-20 Irvine neighborhood crime zones** with realistic crime statistics. This powers the `get_crime_stats` tool which does point-in-polygon lookup.

Each entry must conform to the `CrimeZone` interface:

```typescript
interface CrimeZone {
  zone_name: string;
  zone_polygon: [number, number][]; // [lat, lng] coordinate rings
  violent_crime_rate_per_100k: number;
  property_crime_rate_per_100k: number;
  total_incidents_2024: number;
  comparison_to_city_avg: "below" | "average" | "above";
  comparison_to_national_avg: "well_below" | "below" | "average" | "above";
}
```

### Requirements:

- **`zone_name`**: Real Irvine neighborhood/village names. Include at least these: Woodbridge, Turtle Rock, University Park, Northwood, Northwood Pointe, Portola Springs, Quail Hill, Stonegate, Cypress Village, Great Park, Spectrum/Irvine Business Complex, West Irvine, El Camino Real, Oak Creek, Shady Canyon, Orchard Hills.
- **`zone_polygon`**: Array of `[lat, lng]` coordinate pairs forming a closed polygon around each neighborhood. Use 4-8 points per polygon. The polygons should approximately tile the Irvine area so every property coordinate in `properties.json` falls within some zone. They can overlap slightly at edges — the tool will pick the first match.
- **Crime rates**: Irvine is very safe. National averages: ~380 violent crimes / 100k, ~2,000 property crimes / 100k. Irvine citywide: ~31 violent / 100k, ~1,400 property / 100k.
  - Lowest zones (residential cores like Turtle Rock, Shady Canyon): violent 10-20, property 400-800
  - Average zones (Woodbridge, Northwood): violent 25-40, property 1,000-1,500
  - Higher zones (near freeways/commercial like Spectrum, IBC): violent 50-80, property 2,000-3,000
  - There MUST be meaningful variation between zones. If every zone looks the same, the feature is pointless for the demo.
- **`total_incidents_2024`**: Plausible absolute number. Higher population zones have more total incidents even if per-capita rate is low.
- **`comparison_to_city_avg`**: Based on whether the zone's combined rate is below/at/above Irvine's average.
- **`comparison_to_national_avg`**: Almost all Irvine zones are `"well_below"` or `"below"` national average. Only the Spectrum/IBC area might be `"average"`.

### Polygon tips:

Each polygon should be a ring of coordinates going clockwise. The first and last point should be the same (closed ring). Example for a small zone:

```json
{
  "zone_name": "Turtle Rock",
  "zone_polygon": [
    [33.6350, -117.8050],
    [33.6350, -117.7850],
    [33.6500, -117.7850],
    [33.6500, -117.8050],
    [33.6350, -117.8050]
  ],
  "violent_crime_rate_per_100k": 12,
  "property_crime_rate_per_100k": 520,
  "total_incidents_2024": 18,
  "comparison_to_city_avg": "below",
  "comparison_to_national_avg": "well_below"
}
```

**Critical:** Every property in `data/properties.json` must fall inside at least one crime zone polygon. Verify this by checking that each property's `[lat, lng]` is within the bounding box of some zone. If a property would fall outside all zones, expand a nearby zone's polygon to include it.

The file should be a JSON array: `[ {...}, {...}, ... ]`

**Files touched:** `data/crime-stats.json`

---

## Task 4: Validate dataset cross-references

After creating all three files, verify:

1. **Property coordinates are in Irvine**: Every property's lat is between 33.62-33.75 and lng is between -117.88 and -117.68.
2. **Crime zones cover all properties**: Every property coordinate falls inside at least one crime zone polygon.
3. **Comps are near properties**: For each property, there should be at least 3 comparable sales within ~1 mile (roughly 0.015 degrees of lat/lng).
4. **JSON is valid**: All three files parse without errors. Run `node -e "JSON.parse(require('fs').readFileSync('data/properties.json','utf8'))"` for each file.
5. **Types match**: Every field name and type matches the interfaces in `AGENTS.md` exactly. No extra fields, no missing fields.

---

## Completion checklist

- [ ] `data/properties.json` — 40 entries, all valid `Property` objects, spread across 10+ neighborhoods
- [ ] `data/comparable-sales.json` — 100 entries, all valid `ComparableSale` objects, good spatial distribution
- [ ] `data/crime-stats.json` — 15-20 zones, all valid `CrimeZone` objects, polygons cover all property locations, meaningful variation in crime rates
- [ ] All JSON files parse without errors
- [ ] Property coordinates are within Irvine bounds
- [ ] Commit with: `feat(data): create mock properties, comparable sales, and crime stats datasets`

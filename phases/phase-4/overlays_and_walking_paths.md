# Phase 4 — Person B (Map + Visualization)

**Branch:** `phase-4/person-b`
**Role:** Build the drill-down map overlays — flood zone polygons, crime zone shading, togglable amenity layers, and walking path lines from properties to nearby amenities. Wire overlay visibility through `MapView` props so the detail panel's dimension clicks actually toggle layers on the map.
**Time budget:** ~5-6 hours
**Depends on:** Phase 3 merged (MapView with glow markers, DetailPanel with radar chart, all working)

Read `AGENTS.md` at the project root before starting. Follow all coding conventions listed there.

---

## Pre-flight

```bash
git checkout main && git pull
git checkout -b phase-4/person-b
```

---

## Context: Current state of overlay-related code

- `MapView.tsx` (155 lines) — renders glow markers and default amenity markers. Accepts `defaultAmenityOverlays` prop. No overlay layer support yet.
- `MapOverlays.tsx` (58 lines) — exports `renderAmenityMarkers()` (used by MapView) and a shell `MapOverlays` component (unused). Has `MapOverlaysProps` with `crimeZones`, `floodZone`, `visibleLayers` — all `void`-ed.
- `data/crime-stats.json` — 16 crime zones with `zone_polygon: [lat, lng][]` arrays.
- `lib/types.ts` — `CrimeZone` (zone_polygon, rates, comparison fields) and `FloodZoneFeature` (type, geometry, properties).
- `DetailPanel.tsx` — calls `onToggleOverlay(dimension)` when score bars or radar labels are clicked. Currently wired to `console.log` in `page.tsx`.
- `lib/constants.ts` — `GLOW_THRESHOLDS` (great: 7.5, decent: 5).

Person C will wire overlay toggle state in `page.tsx` and pass `visibleOverlays` down to `MapView`. You build the rendering logic.

---

## Task 1: Add `visibleOverlays` prop to `MapView`

Update `MapViewProps` in `app/components/map/MapView.tsx` to accept the overlay state from the parent:

```typescript
export interface MapViewProps {
  properties?: ScoredProperty[];
  selectedPropertyId?: string | null;
  onSelectProperty?: (id: string) => void;
  defaultAmenityOverlays?: string[];
  visibleOverlays?: string[];      // NEW — dimension keys toggled from DetailPanel
  selectedProperty?: ScoredProperty | null; // NEW — for overlay data access
}
```

The `visibleOverlays` array contains dimension keys like `"safety"`, `"climate_risk"`, `"schools"`, `"transit"`, etc. Each key maps to a specific overlay layer:

| Dimension key | Overlay to render |
|---|---|
| `safety` | Crime zone polygons |
| `climate_risk` | Flood zone fill (for selected property) |
| `schools` | School amenity markers + walking paths |
| `transit` | Bus/train amenity markers + walking paths |
| `walkability` | Park/supermarket markers + walking paths |
| `greenness` | Park markers |
| `noise` | (no overlay — informational only) |
| `financial_health` | (no overlay — informational only) |

**Files touched:** `app/components/map/MapView.tsx`

---

## Task 2: Implement crime zone polygon overlay

Build the crime overlay in `app/components/map/MapOverlays.tsx`. This renders `CrimeZone` polygons from `data/crime-stats.json` as colored fill layers on the map.

### Create a helper function:

```typescript
import crimeZonesData from "@/data/crime-stats.json";
import type { CrimeZone } from "@/lib/types";

const crimeZones = crimeZonesData as CrimeZone[];

function getCrimeColor(zone: CrimeZone): string {
  switch (zone.comparison_to_city_avg) {
    case "below":
      return "rgba(111,143,108,0.18)";   // sage — safer than average
    case "average":
      return "rgba(192,145,79,0.18)";    // ochre — average
    case "above":
      return "rgba(185,114,91,0.22)";    // terracotta — above average crime
    default:
      return "rgba(119,100,71,0.1)";
  }
}

export function renderCrimeOverlay(map: mapboxgl.Map): void {
  if (map.getSource("crime-zones")) return;

  const features = crimeZones.map((zone) => ({
    type: "Feature" as const,
    properties: {
      name: zone.zone_name,
      color: getCrimeColor(zone),
      violent: zone.violent_crime_rate_per_100k,
      property: zone.property_crime_rate_per_100k,
      comparison: zone.comparison_to_city_avg,
    },
    geometry: {
      type: "Polygon" as const,
      coordinates: [zone.zone_polygon.map(([lat, lng]) => [lng, lat])],
    },
  }));

  map.addSource("crime-zones", {
    type: "geojson",
    data: { type: "FeatureCollection", features },
  });

  map.addLayer({
    id: "crime-zones-fill",
    type: "fill",
    source: "crime-zones",
    paint: {
      "fill-color": ["get", "color"],
      "fill-opacity": 0.6,
    },
  });

  map.addLayer({
    id: "crime-zones-outline",
    type: "line",
    source: "crime-zones",
    paint: {
      "line-color": "rgba(119,100,71,0.25)",
      "line-width": 1,
    },
  });
}

export function removeCrimeOverlay(map: mapboxgl.Map): void {
  if (map.getLayer("crime-zones-outline")) map.removeLayer("crime-zones-outline");
  if (map.getLayer("crime-zones-fill")) map.removeLayer("crime-zones-fill");
  if (map.getSource("crime-zones")) map.removeSource("crime-zones");
}
```

### Important: CrimeZone polygon coordinate order

The `zone_polygon` in `data/crime-stats.json` stores coordinates as `[lat, lng]` pairs. Mapbox GeoJSON expects `[lng, lat]`. Make sure to swap them in the mapping: `zone.zone_polygon.map(([lat, lng]) => [lng, lat])`.

**Files touched:** `app/components/map/MapOverlays.tsx`

---

## Task 3: Implement flood zone overlay for selected property

The flood overlay highlights the flood risk area around the currently selected property. Use the `ClimateRiskResult` from the selected `ScoredProperty` to render a colored circle or polygon.

Since FEMA returns a risk level but not a full polygon geometry in our tool response, render a radius circle around the property to indicate flood risk:

```typescript
function getFloodColor(riskLevel: string): string {
  switch (riskLevel) {
    case "high":
      return "rgba(185,114,91,0.25)";
    case "moderate":
      return "rgba(192,145,79,0.2)";
    default:
      return "rgba(111,143,108,0.12)";
  }
}

export function renderFloodOverlay(
  map: mapboxgl.Map,
  lat: number,
  lng: number,
  riskLevel: string,
): void {
  removeFloodOverlay(map);

  const radiusKm = riskLevel === "high" ? 1.2 : riskLevel === "moderate" ? 0.8 : 0.5;
  const center = [lng, lat] as [number, number];
  const points = 64;
  const coords: [number, number][] = [];

  for (let i = 0; i < points; i++) {
    const angle = (i / points) * 2 * Math.PI;
    const dx = (radiusKm / 111.32) * Math.cos(angle);
    const dy = (radiusKm / (111.32 * Math.cos((lat * Math.PI) / 180))) * Math.sin(angle);
    coords.push([center[0] + dy, center[1] + dx]);
  }
  coords.push(coords[0]);

  map.addSource("flood-zone", {
    type: "geojson",
    data: {
      type: "Feature",
      properties: {},
      geometry: { type: "Polygon", coordinates: [coords] },
    },
  });

  map.addLayer({
    id: "flood-zone-fill",
    type: "fill",
    source: "flood-zone",
    paint: {
      "fill-color": getFloodColor(riskLevel),
      "fill-opacity": 0.7,
    },
  });

  map.addLayer({
    id: "flood-zone-outline",
    type: "line",
    source: "flood-zone",
    paint: {
      "line-color": getFloodColor(riskLevel).replace(/[\d.]+\)$/, "0.5)"),
      "line-width": 1.5,
      "line-dasharray": [4, 2],
    },
  });
}

export function removeFloodOverlay(map: mapboxgl.Map): void {
  if (map.getLayer("flood-zone-outline")) map.removeLayer("flood-zone-outline");
  if (map.getLayer("flood-zone-fill")) map.removeLayer("flood-zone-fill");
  if (map.getSource("flood-zone")) map.removeSource("flood-zone");
}
```

**Files touched:** `app/components/map/MapOverlays.tsx`

---

## Task 4: Implement togglable amenity overlay markers

When the user clicks a dimension in the detail panel (e.g., "Schools"), show the matching amenity markers for the selected property. Amenities are in `selectedProperty.nearby_amenities`.

### Create filtered amenity rendering:

```typescript
const DIMENSION_TO_AMENITY_TYPES: Record<string, string[]> = {
  schools: ["school", "library", "kindergarten", "playground"],
  transit: ["bus_stop", "bus_station", "train_station"],
  walkability: ["park", "supermarket", "marketplace"],
  greenness: ["park", "garden"],
};

export function renderFilteredAmenityMarkers(
  map: mapboxgl.Map,
  amenities: AmenityResult[],
  dimensionKey: string,
): mapboxgl.Marker[] {
  const allowedTypes = DIMENSION_TO_AMENITY_TYPES[dimensionKey];
  if (!allowedTypes) return [];

  const filtered = amenities.filter((a) => allowedTypes.includes(a.type));
  return renderAmenityMarkers(map, filtered);
}
```

### In `MapView.tsx`, add an effect to manage overlay amenity markers:

Track overlay markers separately from default amenity markers:

```typescript
const overlayAmenityMarkersRef = useRef<mapboxgl.Marker[]>([]);
```

Add a `useEffect` that reacts to `visibleOverlays` and `selectedProperty`:

```typescript
useEffect(() => {
  const map = mapRef.current;
  if (!map || !selectedProperty) return;

  // Clear previous overlay amenity markers
  overlayAmenityMarkersRef.current.forEach((m) => m.remove());
  overlayAmenityMarkersRef.current = [];

  // Crime overlay
  if (visibleOverlays.includes("safety")) {
    renderCrimeOverlay(map);
  } else {
    removeCrimeOverlay(map);
  }

  // Flood overlay
  if (visibleOverlays.includes("climate_risk")) {
    renderFloodOverlay(
      map,
      selectedProperty.property.lat,
      selectedProperty.property.lng,
      selectedProperty.climate.risk_level,
    );
  } else {
    removeFloodOverlay(map);
  }

  // Amenity overlays (schools, transit, walkability, greenness)
  const amenityDimensions = ["schools", "transit", "walkability", "greenness"];
  for (const dim of amenityDimensions) {
    if (visibleOverlays.includes(dim)) {
      const markers = renderFilteredAmenityMarkers(
        map,
        selectedProperty.nearby_amenities,
        dim,
      );
      overlayAmenityMarkersRef.current.push(...markers);
    }
  }

  return () => {
    overlayAmenityMarkersRef.current.forEach((m) => m.remove());
    overlayAmenityMarkersRef.current = [];
    removeCrimeOverlay(map);
    removeFloodOverlay(map);
  };
}, [visibleOverlays, selectedProperty]);
```

**Files touched:** `app/components/map/MapView.tsx`, `app/components/map/MapOverlays.tsx`

---

## Task 5: Add walking path lines with Mapbox Directions API

Draw faint dashed walking path lines from the selected property to its nearby amenities when an amenity overlay is visible. Use the Mapbox Directions API for real walking routes.

### Create `app/components/map/WalkingPaths.ts`:

```typescript
import mapboxgl from "mapbox-gl";
import type { AmenityResult } from "@/lib/types";

const DIRECTIONS_BASE = "https://api.mapbox.com/directions/v5/mapbox/walking";

interface WalkingRoute {
  amenity: AmenityResult;
  geometry: GeoJSON.LineString;
  durationMinutes: number;
}

async function fetchWalkingRoute(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number,
): Promise<GeoJSON.LineString | null> {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  if (!token) return null;

  try {
    const url = `${DIRECTIONS_BASE}/${originLng},${originLat};${destLng},${destLat}?geometries=geojson&overview=simplified&access_token=${token}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) return null;

    const data = await response.json();
    return data.routes?.[0]?.geometry ?? null;
  } catch (error) {
    console.error("[walking-paths] Failed to fetch route:", error);
    return null;
  }
}

export async function renderWalkingPaths(
  map: mapboxgl.Map,
  propertyLat: number,
  propertyLng: number,
  amenities: AmenityResult[],
): Promise<string[]> {
  const sourceIds: string[] = [];
  const nearest = amenities.slice(0, 3);

  const routes = await Promise.all(
    nearest.map(async (amenity, index) => {
      const geometry = await fetchWalkingRoute(
        propertyLat,
        propertyLng,
        amenity.lat,
        amenity.lng,
      );
      return { amenity, geometry, index };
    }),
  );

  for (const { amenity, geometry, index } of routes) {
    if (!geometry) continue;

    const sourceId = `walking-path-${index}`;
    const layerId = `walking-path-line-${index}`;

    if (map.getSource(sourceId)) {
      if (map.getLayer(layerId)) map.removeLayer(layerId);
      map.removeSource(sourceId);
    }

    map.addSource(sourceId, {
      type: "geojson",
      data: { type: "Feature", properties: {}, geometry },
    });

    map.addLayer({
      id: layerId,
      type: "line",
      source: sourceId,
      paint: {
        "line-color": "rgba(119,100,71,0.35)",
        "line-width": 2,
        "line-dasharray": [4, 3],
      },
    });

    sourceIds.push(sourceId);
  }

  return sourceIds;
}

export function removeWalkingPaths(map: mapboxgl.Map): void {
  for (let i = 0; i < 10; i++) {
    const layerId = `walking-path-line-${i}`;
    const sourceId = `walking-path-${i}`;
    if (map.getLayer(layerId)) map.removeLayer(layerId);
    if (map.getSource(sourceId)) map.removeSource(sourceId);
  }
}
```

### Wire into the overlay effect in `MapView.tsx`:

Inside the overlay `useEffect`, after rendering amenity markers for a dimension, also render walking paths:

```typescript
import { renderWalkingPaths, removeWalkingPaths } from "@/app/components/map/WalkingPaths";

// Inside the overlay useEffect:
removeWalkingPaths(map);

const amenityDimensions = ["schools", "transit", "walkability", "greenness"];
const activeAmenityDimension = amenityDimensions.find((dim) =>
  visibleOverlays.includes(dim),
);

if (activeAmenityDimension && selectedProperty) {
  const allowedTypes = DIMENSION_TO_AMENITY_TYPES[activeAmenityDimension] ?? [];
  const filtered = selectedProperty.nearby_amenities.filter((a) =>
    allowedTypes.includes(a.type),
  );
  renderWalkingPaths(
    map,
    selectedProperty.property.lat,
    selectedProperty.property.lng,
    filtered,
  );
}
```

**Files touched:** `app/components/map/WalkingPaths.ts` (new), `app/components/map/MapView.tsx`

---

## Task 6: Clean up dead code

Remove or repurpose dead code identified in the Phase 3 audit:

### `PropertyMarker.tsx`:
- `createMarkerElement` and the `PropertyMarker` component are unused (replaced by `GlowMarker.tsx` in Phase 3)
- Delete the file entirely, or keep only if you want to use it for something else
- If deleted, verify no other files import from it

### `MapOverlays.tsx`:
- The `MapOverlays` React component shell (`<div data-component="MapOverlays" />`) is unused
- Either remove it or replace it with a proper React component that manages overlay state if you prefer a component-based approach over the imperative functions
- The `void` props pattern should be removed

**Files touched:** `app/components/map/PropertyMarker.tsx` (delete or gut), `app/components/map/MapOverlays.tsx` (clean up shell)

---

## Task 7: Add staggered animation for overlay markers

When overlay markers appear, they should fade in with a staggered delay rather than appearing all at once. Since Mapbox markers are DOM elements, apply CSS animations:

### Add to `app/globals.css` (coordinate with team — this is a shared file):

```css
@keyframes marker-fade-in {
  from {
    opacity: 0;
    transform: scale(0.6) translateY(8px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

.overlay-marker-enter {
  animation: marker-fade-in 0.35s ease-out both;
}
```

### Apply in `renderAmenityMarkers` and `renderFilteredAmenityMarkers`:

When creating each marker element, add the animation class with a staggered delay:

```typescript
element.classList.add("overlay-marker-enter");
element.style.animationDelay = `${index * 60}ms`;
```

This creates a cascade effect where markers pop in one after another.

**Files touched:** `app/globals.css` (coordinate), `app/components/map/MapOverlays.tsx`

---

## Task 8: Test all overlays

1. Run `pnpm dev`
2. Submit a query, wait for results
3. Click a property marker or result card to open the detail panel
4. Click the **Safety** score bar → crime zones should appear as colored polygons on the map
5. Click **Safety** again → crime zones should disappear
6. Click **Climate Risk** → flood risk circle should appear around the selected property
7. Click **Schools** → school amenity markers should appear with walking path lines
8. Click a different property → overlays should update for the new property
9. Close the detail panel → all overlays should clear
10. Verify staggered fade-in animation on amenity markers
11. Verify walking paths have dashed line style and connect to the correct amenities
12. Run `pnpm build` — must succeed

---

## Completion checklist

- [ ] `MapView.tsx` accepts `visibleOverlays` and `selectedProperty` props
- [ ] Crime zone polygons render with sage/ochre/terracotta coloring based on `comparison_to_city_avg`
- [ ] Flood zone circle renders around selected property, colored by risk level
- [ ] Togglable amenity markers appear/disappear when dimensions are clicked in the detail panel
- [ ] Walking path lines from Mapbox Directions API connect properties to nearest amenities
- [ ] Overlays clear when detail panel closes or property changes
- [ ] Dead code cleaned up (`PropertyMarker.tsx`, `MapOverlays` shell component)
- [ ] Staggered fade-in animation on overlay markers
- [ ] Coordinate order correct: `zone_polygon [lat,lng]` → Mapbox `[lng,lat]`
- [ ] All files under 300 lines
- [ ] `pnpm build` succeeds
- [ ] Commit with: `feat(map): add flood, crime, and amenity overlays with walking paths`

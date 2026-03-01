# Phase 2 — Person B (Map + Visualization)

**Branch:** `phase-2/person-b`
**Role:** Build the Mapbox map with a warm traditional-map theme, render property markers, handle selection. No rich halo effects yet — those come in Phase 3.
**Time budget:** ~5-6 hours
**Depends on:** Phase 1 merged (types, constants, component shells available)

Read `AGENTS.md` at the project root before starting. Follow all coding conventions listed there.

---

## Pre-flight

```bash
git checkout main && git pull
git checkout -b phase-2/person-b
```

Verify `.env.local` has your Mapbox token:
```
NEXT_PUBLIC_MAPBOX_TOKEN=<your token>
```

You also need the Mapbox CSS. Add it to `app/layout.tsx` or import it in your map component. Since `layout.tsx` is frozen, import it directly in your component:
```typescript
import "mapbox-gl/dist/mapbox-gl.css";
```

---

## Task 1: Implement `app/components/map/MapView.tsx`

Replace the Phase 1 shell. This is the main map component that fills the right side of the split view.

### Behavior:
- Initialize a Mapbox GL JS map with the shared `MAP_STYLE` from `@/lib/constants` (`mapbox://styles/mapbox/streets-v12` in the current theme direction)
- Center on Irvine, CA (use `IRVINE_CENTER` and `MAP_DEFAULT_ZOOM` from `@/lib/constants`)
- Accept a `properties` prop (array of `ScoredProperty`) and render a marker for each
- Accept a `selectedPropertyId` prop and visually highlight the selected marker
- Accept an `onSelectProperty` callback, called when a marker is clicked
- When `properties` changes, fit the map bounds to contain all markers with padding
- Clean up the map instance on unmount

### Implementation notes:

Use a `useRef` for the map container div and `useEffect` for initialization:

```typescript
"use client";

import { useRef, useEffect, useCallback } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import type { ScoredProperty } from "@/lib/types";
import { IRVINE_CENTER, MAP_DEFAULT_ZOOM, MAP_STYLE } from "@/lib/constants";

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!;
```

### Map initialization pattern:
```typescript
const mapContainer = useRef<HTMLDivElement>(null);
const mapRef = useRef<mapboxgl.Map | null>(null);
const markersRef = useRef<mapboxgl.Marker[]>([]);

useEffect(() => {
  if (!mapContainer.current || mapRef.current) return;

  const map = new mapboxgl.Map({
    container: mapContainer.current,
    style: MAP_STYLE,
    center: [IRVINE_CENTER.lng, IRVINE_CENTER.lat],
    zoom: MAP_DEFAULT_ZOOM,
  });

  map.addControl(new mapboxgl.NavigationControl(), "top-right");
  mapRef.current = map;

  return () => {
    map.remove();
    mapRef.current = null;
  };
}, []);
```

### Rendering markers:

When `properties` changes, clear old markers and create new ones. For Phase 2, use simple colored circle markers (the richer halo treatment comes in Phase 3):

- Create a custom HTML element for each marker: a `div` with a colored circle
- Color based on `overall_score`: green (>=7.5), amber (>=5), red (<5)
- Show the rank number (1, 2, 3...) inside the marker
- Add a click listener that calls `onSelectProperty(property.property.id)`

### Fitting bounds:

When properties are provided, compute a `LngLatBounds` that contains all property coordinates and call `map.fitBounds(bounds, { padding: 60 })`.

### Selected state:

When `selectedPropertyId` changes, visually distinguish the selected marker (e.g., larger size, brighter color, or a ring). A simple approach: give the selected marker's element an extra CSS class.

### Return JSX:

```tsx
return (
  <div ref={mapContainer} className="w-full h-full" />
);
```

The parent layout controls the size of the map container. The map fills it completely.

### Props interface:
```typescript
export interface MapViewProps {
  properties?: ScoredProperty[];
  selectedPropertyId?: string | null;
  onSelectProperty?: (id: string) => void;
}
```

**Files touched:** `app/components/map/MapView.tsx`

---

## Task 2: Implement `app/components/map/PropertyMarker.tsx`

This is a helper that creates the DOM element for a map marker. It does NOT use React rendering — it creates a raw DOM element that Mapbox uses.

### Behavior:
- Export a function `createMarkerElement(score, rank, isSelected)` that returns an `HTMLDivElement`
- The element is a circle (32x32px, or 40x40 if selected) with:
  - Background color based on score (sage/ochre/terracotta using the `GLOW_THRESHOLDS` from constants)
  - The rank number centered in white text
  - Rounded full, flex centered
  - A subtle border
- For the #1 ranked property, add a gentle CSS pulse class (the `pulse-glow` class from `globals.css`)

### Implementation:
```typescript
import { GLOW_THRESHOLDS } from "@/lib/constants";

export function createMarkerElement(
  score: number,
  rank: number,
  isSelected: boolean = false
): HTMLDivElement {
  const el = document.createElement("div");

  const size = isSelected ? 44 : 36;
  const bgColor =
    score >= GLOW_THRESHOLDS.great
      ? "rgb(111, 143, 108)"
      : score >= GLOW_THRESHOLDS.decent
        ? "rgb(192, 145, 79)"
        : "rgb(185, 114, 91)";

  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.borderRadius = "50%";
  el.style.backgroundColor = bgColor;
  el.style.display = "flex";
  el.style.alignItems = "center";
  el.style.justifyContent = "center";
  el.style.color = "white";
  el.style.fontWeight = "700";
  el.style.fontSize = "14px";
  el.style.cursor = "pointer";
  el.style.border = isSelected ? "3px solid rgba(255,248,235,0.95)" : "2px solid rgba(255,248,235,0.55)";
  el.style.transition = "all 0.2s ease";
  el.textContent = String(rank);

  if (rank === 1) {
    el.classList.add("pulse-glow");
  }

  return el;
}
```

**Files touched:** `app/components/map/PropertyMarker.tsx`

---

## Task 3: Implement `app/components/map/MapOverlays.tsx`

For Phase 2, this component is a minimal pass-through. Full overlay rendering (flood zones, crime polygons, walking paths) comes in Phase 4. For now, just render amenity markers as simple small dots on the map.

### Behavior:
- Accept `amenities` (array of `AmenityResult`) and the Mapbox map instance
- For each amenity, add a small marker (12px circle, ink-toned with slight opacity) with a popup showing the name and type
- Clean up markers when amenities change or component unmounts

### Implementation approach:

Since this component needs access to the map instance, accept it as a prop or use a context/ref pattern. The simplest approach is to have `MapView` call a helper function rather than rendering a child component:

```typescript
import mapboxgl from "mapbox-gl";
import type { AmenityResult } from "@/lib/types";

export function renderAmenityMarkers(
  map: mapboxgl.Map,
  amenities: AmenityResult[]
): mapboxgl.Marker[] {
  return amenities.map((amenity) => {
    const el = document.createElement("div");
    el.style.width = "10px";
    el.style.height = "10px";
    el.style.borderRadius = "50%";
    el.style.backgroundColor = "rgba(53, 43, 31, 0.62)";
    el.style.border = "1px solid rgba(255, 248, 235, 0.7)";

    const marker = new mapboxgl.Marker({ element: el })
      .setLngLat([amenity.lng, amenity.lat])
      .setPopup(
        new mapboxgl.Popup({ offset: 10 }).setHTML(
          `<div style="color:#000;font-size:12px"><strong>${amenity.name}</strong><br/>${amenity.type}</div>`
        )
      )
      .addTo(map);

    return marker;
  });
}
```

Keep the React shell component from Phase 1 as well — it will be used in Phase 4 when we add real overlay layers. For now it can re-export the helper function.

**Files touched:** `app/components/map/MapOverlays.tsx`

---

## Task 4: Keep `GlowMarker.tsx`, `DetailPanel.tsx`, `RadarChart.tsx`, `StreetViewPhoto.tsx` as shells

These components are implemented in Phase 3. Do not modify them in Phase 2 — leave the Phase 1 shells in place. They'll have no runtime usage yet.

---

## Task 5: Test the map in isolation

Before the merge, you can test the map component works by temporarily importing it in `page.tsx` (coordinate with Person C, or create a temporary test page at `app/test-map/page.tsx`):

```tsx
"use client";

import { MapView } from "@/app/components/map/MapView";

export default function TestMap() {
  return (
    <div className="w-screen h-screen">
      <MapView />
    </div>
  );
}
```

Verify:
1. Map renders with the warm traditional-map theme
2. Map is centered on Irvine
3. Navigation controls work
4. No console errors

To test with markers, create a mock `ScoredProperty` array using data from `data/properties.json`:

```tsx
import properties from "@/data/properties.json";
import type { ScoredProperty } from "@/lib/types";

// Create minimal mock scored properties for testing
const mockScored: ScoredProperty[] = properties.slice(0, 5).map((p, i) => ({
  property: p,
  overall_score: 8 - i,
  dimension_scores: { transit: 7, walkability: 7, schools: 7, safety: 7, noise: 7, greenness: 7, financial_health: 7, climate_risk: 7 },
  streetscape: { greenness: 7, walkability: 7, aesthetic: 7, safety_feel: 7, reasoning: "", image_url: "" },
  crime: { neighborhood: "", violent_crime_rate: 0, property_crime_rate: 0, total_incidents: 0, vs_city_avg: "", vs_national_avg: "", safety_grade: "A" as const },
  climate: { flood_zone: "X", risk_level: "minimal" as const, description: "" },
  nearby_amenities: [],
  valuation: { asking_price_per_sqft: 0, area_median_per_sqft: 0, percentile: 50, comparable_sales: [], assessment: "" },
  ai_summary: "Test property",
}));
```

Delete the test page before committing (or add it to `.gitignore` if helpful for debugging).

---

## Task 6: Verify build

```bash
pnpm build
```

Fix any TypeScript errors. The build must succeed.

---

## Completion checklist

- [ ] `MapView.tsx` — Mapbox streets-style map, centered on Irvine, navigation controls, renders markers from `properties` prop, fits bounds, selection highlighting, click handler
- [ ] `PropertyMarker.tsx` — `createMarkerElement()` function, colored circles with rank numbers, score-based colors, pulse class on #1
- [ ] `MapOverlays.tsx` — `renderAmenityMarkers()` helper for basic amenity dots with popups
- [ ] Map renders correctly in the browser with the warm traditional-map theme
- [ ] Markers render at correct positions for test data
- [ ] Mapbox CSS imported correctly (no unstyled map)
- [ ] No modifications to frozen/shared files
- [ ] `pnpm build` succeeds
- [ ] Commit with: `feat(map): implement Mapbox map with property markers and selection`

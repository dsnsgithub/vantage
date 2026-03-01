# Phase 5 — Person B (Map + Visualization)

**Branch:** `phase-5/person-b`
**Role:** Upgrade the map from flat streets-v12 to Mapbox Standard style with 3D terrain, dawn lighting, and tilted perspective. Build the cinematic drone-pan camera controller for the landing page and loading states. Create a Zillow-style listing popover for full property details. Adjust existing markers and overlays for 3D terrain.
**Time budget:** ~5-6 hours
**Depends on:** Phase 4 merged (overlays, walking paths, and overlay toggling all working). Person A updates `lib/constants.ts` with new map constants.

Read `AGENTS.md` at the project root before starting. Follow all coding conventions listed there.

---

## Pre-flight

```bash
git checkout main && git pull
git checkout -b phase-5/person-b
```

---

## Context: Current map state

- `MapView.tsx` (155 lines) uses `MAP_STYLE = "mapbox://styles/mapbox/streets-v12"` from `lib/constants.ts`.
- Map initializes with `zoom: 12`, no pitch or bearing.
- Glow markers, amenity markers, crime/flood overlays, and walking paths are all working from Phase 4.
- Person A will update `lib/constants.ts` to export `MAP_STYLE`, `MAP_LIGHT_PRESET`, `MAP_PITCH`, `MAP_BEARING`.

---

## Task 1: Switch MapView to Standard style with 3D terrain and dawn lighting

Update `app/components/map/MapView.tsx` to use the new constants and enable 3D features.

### Update the map initialization:

```typescript
import {
  IRVINE_CENTER,
  MAP_DEFAULT_ZOOM,
  MAP_STYLE,
  MAP_LIGHT_PRESET,
  MAP_PITCH,
  MAP_BEARING,
} from "@/lib/constants";
```

Update the `new mapboxgl.Map()` call:

```typescript
const map = new mapboxgl.Map({
  container: containerRef.current,
  style: MAP_STYLE,
  center: [IRVINE_CENTER.lng, IRVINE_CENTER.lat],
  zoom: MAP_DEFAULT_ZOOM,
  pitch: MAP_PITCH,
  bearing: MAP_BEARING,
});
```

### Set dawn lighting after the map loads:

```typescript
map.on("style.load", () => {
  map.setConfigProperty("basemap", "lightPreset", MAP_LIGHT_PRESET);
});
```

### Enable 3D terrain:

After the style loads, add terrain:

```typescript
map.on("style.load", () => {
  map.setConfigProperty("basemap", "lightPreset", MAP_LIGHT_PRESET);

  if (!map.getSource("mapbox-dem")) {
    map.addSource("mapbox-dem", {
      type: "raster-dem",
      url: "mapbox://mapbox.mapbox-terrain-dem-v1",
      tileSize: 512,
      maxzoom: 14,
    });
  }

  map.setTerrain({ source: "mapbox-dem", exaggeration: 1.2 });
});
```

### Update NavigationControl:

Remove the compass since it can be confusing with a tilted view:

```typescript
map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");
```

**Files touched:** `app/components/map/MapView.tsx`

---

## Task 2: Create `DroneLanding.tsx` — cinematic camera controller

Build a module that controls the map camera for the cinematic landing and loading states. This is not a React component that renders a map — it's a controller that operates on an existing `mapboxgl.Map` instance.

### Create `app/components/map/DroneLanding.tsx`:

```typescript
"use client";

import { MAP_LIGHT_PRESET, IRVINE_CENTER } from "@/lib/constants";
import type mapboxgl from "mapbox-gl";

export interface DroneConfig {
  pitch: number;
  zoom: number;
  bearingSpeed: number;
}

const DEFAULT_CONFIG: DroneConfig = {
  pitch: 72,
  zoom: 14.5,
  bearingSpeed: 0.01,
};

export function startDroneMode(
  map: mapboxgl.Map,
  config: DroneConfig = DEFAULT_CONFIG,
): () => void {
  let bearing = map.getBearing();
  let animationId: number | null = null;
  let running = true;

  map.setConfigProperty("basemap", "lightPreset", MAP_LIGHT_PRESET);

  map.easeTo({
    center: [IRVINE_CENTER.lng, IRVINE_CENTER.lat],
    pitch: config.pitch,
    zoom: config.zoom,
    bearing,
    duration: 2000,
  });

  const animate = () => {
    if (!running) return;
    bearing += config.bearingSpeed;
    map.setBearing(bearing);
    animationId = requestAnimationFrame(animate);
  };

  setTimeout(() => {
    if (running) animate();
  }, 2200);

  return () => {
    running = false;
    if (animationId !== null) {
      cancelAnimationFrame(animationId);
    }
  };
}

export function stopDroneMode(
  map: mapboxgl.Map,
  targetBounds: mapboxgl.LngLatBounds,
): void {
  map.fitBounds(targetBounds, {
    padding: 60,
    maxZoom: 14,
    pitch: 60,
    bearing: -30,
    duration: 2500,
    essential: true,
  });
}
```

### How it works:

1. `startDroneMode()` takes the map and eases it to a high-pitch aerial view over Irvine, then starts a `requestAnimationFrame` loop that slowly rotates the bearing. Returns a cleanup function.
2. `stopDroneMode()` smoothly transitions from the aerial view to the results bounds using `fitBounds` with the tilted perspective.
3. Dawn lighting is enforced on start.

Person C will call `startDroneMode()` when the landing page mounts and `stopDroneMode()` when results arrive.

**Files touched:** `app/components/map/DroneLanding.tsx` (new)

---

## Task 3: Expose map ref for landing integration

Person C needs access to the map instance from `page.tsx` to control drone mode. Update `MapView` to accept a callback ref:

### Add an `onMapReady` prop:

```typescript
export interface MapViewProps {
  properties?: ScoredProperty[];
  selectedPropertyId?: string | null;
  onSelectProperty?: (id: string) => void;
  defaultAmenityOverlays?: string[];
  visibleOverlays?: string[];
  selectedProperty?: ScoredProperty | null;
  onMapReady?: (map: mapboxgl.Map) => void;  // NEW
}
```

Call it after the map initializes:

```typescript
map.on("style.load", () => {
  map.setConfigProperty("basemap", "lightPreset", MAP_LIGHT_PRESET);
  // ... terrain setup ...
  onMapReady?.(map);
});
```

This lets Person C's `page.tsx` call `startDroneMode(map)` and `stopDroneMode(map, bounds)` at the right moments.

**Files touched:** `app/components/map/MapView.tsx`

---

## Task 4: Build `ListingPopover.tsx` — Zillow-style property details

Create a modal/popover component that shows a full property listing like Zillow. Accessible from a button in the detail panel.

### Create `app/components/detail/ListingPopover.tsx`:

```typescript
"use client";

import { motion, AnimatePresence } from "framer-motion";
import type { ScoredProperty } from "@/lib/types";
import { StreetViewPhoto } from "@/app/components/detail/StreetViewPhoto";

export interface ListingPopoverProps {
  property: ScoredProperty | null;
  onClose: () => void;
}

export function ListingPopover({ property, onClose }: ListingPopoverProps) {
  if (!property) return null;

  const p = property.property;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-6"
        onClick={onClose}
      >
        {/* Backdrop */}
        <div className="absolute inset-0 bg-[rgba(35,28,18,0.4)] backdrop-blur-sm" />

        {/* Content */}
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.96 }}
          transition={{ type: "spring", damping: 25, stiffness: 200 }}
          className="relative z-10 max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[rgba(119,100,71,0.14)] bg-[rgba(255,248,235,0.96)] shadow-[0_40px_100px_rgba(80,60,30,0.2)] backdrop-blur-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close */}
          <button
            onClick={onClose}
            className="absolute right-4 top-4 z-10 rounded-full p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[rgba(119,100,71,0.1)] hover:text-[var(--text-primary)]"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>

          {/* Street View Hero */}
          {property.streetscape.image_url && (
            <div className="h-48 w-full overflow-hidden rounded-t-2xl">
              <StreetViewPhoto
                imageUrl={property.streetscape.image_url}
                alt={`Street view of ${p.address}`}
              />
            </div>
          )}

          <div className="space-y-5 p-6">
            {/* Price + Address */}
            <div>
              <p className="text-2xl font-semibold text-[var(--text-primary)]">
                ${p.price.toLocaleString()}
              </p>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                {p.address}
              </p>
            </div>

            {/* Key Stats Grid */}
            <div className="grid grid-cols-3 gap-3">
              <Stat label="Beds" value={String(p.beds)} />
              <Stat label="Baths" value={String(p.baths)} />
              <Stat label="Sq Ft" value={p.sqft.toLocaleString()} />
              <Stat label="Year Built" value={String(p.year_built)} />
              <Stat label="Type" value={p.property_type.replaceAll("_", " ")} />
              <Stat label="HOA/mo" value={`$${p.hoa_monthly.toLocaleString()}`} />
            </div>

            {/* Description */}
            <div>
              <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
                Description
              </h3>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                {p.description}
              </p>
            </div>

            {/* Valuation */}
            <div>
              <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
                Valuation
              </h3>
              <p className="text-sm text-[var(--text-secondary)]">
                {property.valuation.assessment}
              </p>
              <div className="mt-2 flex gap-4 text-xs text-[var(--text-muted)]">
                <span>$/sqft: ${property.valuation.asking_price_per_sqft}</span>
                <span>Area median: ${property.valuation.area_median_per_sqft}/sqft</span>
                <span>Percentile: {property.valuation.percentile}th</span>
              </div>
            </div>

            {/* AI Summary */}
            <div className="rounded-xl bg-[rgba(119,100,71,0.06)] px-4 py-3">
              <p className="text-xs font-medium text-[var(--text-muted)]">AI Summary</p>
              <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                {property.ai_summary}
              </p>
            </div>

            {/* Score */}
            <div className="flex items-center justify-between border-t border-[rgba(119,100,71,0.1)] pt-4">
              <span className="text-sm font-medium text-[var(--text-muted)]">Overall Score</span>
              <span className="text-lg font-semibold">{property.overall_score}/10</span>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-[rgba(119,100,71,0.05)] px-3 py-2 text-center">
      <p className="text-xs text-[var(--text-muted)]">{label}</p>
      <p className="mt-0.5 text-sm font-medium text-[var(--text-primary)]">{value}</p>
    </div>
  );
}
```

**Files touched:** `app/components/detail/ListingPopover.tsx` (new)

---

## Task 5: Add "View Full Listing" button to DetailPanel

Update `app/components/detail/DetailPanel.tsx` to include a button that triggers the listing popover.

### Add to `DetailPanelProps`:

```typescript
export interface DetailPanelProps {
  property: ScoredProperty | null;
  onClose?: () => void;
  onToggleOverlay?: (dimension: string) => void;
  activeOverlays?: string[];
  onViewListing?: () => void;  // NEW
}
```

### Add the button in the header section, below the score badge:

```tsx
{onViewListing && (
  <button
    onClick={onViewListing}
    className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[rgba(119,100,71,0.14)] bg-[rgba(255,248,235,0.7)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[rgba(255,248,235,1)] hover:text-[var(--text-primary)]"
  >
    View Full Listing
  </button>
)}
```

Person C will wire the `onViewListing` callback in `page.tsx` to open/close `ListingPopover`.

**Files touched:** `app/components/detail/DetailPanel.tsx`

---

## Task 6: Adjust markers and overlays for 3D terrain

With 3D terrain enabled, markers and overlays may need minor adjustments:

### Glow markers:
Mapbox markers sit on top of terrain by default, so glow markers should work without changes. Verify visually.

### Crime/flood overlays:
GeoJSON fill layers drape over terrain automatically with Mapbox Standard style. No code changes needed, but verify the overlays render correctly on tilted/hilly terrain.

### Walking path lines:
Line layers also drape over terrain. Verify the dashed walking paths still look correct.

### Amenity markers:
Same as glow markers — verify they render on top of terrain.

### If markers appear sunken or floating:
Add `anchor: 'bottom'` to marker options if positioning is off:

```typescript
return new mapboxgl.Marker({ element, anchor: "bottom" })
  .setLngLat([entry.property.lng, entry.property.lat])
  .addTo(map);
```

**Files touched:** Potentially `MapView.tsx`, `MapOverlays.tsx` — only if visual verification reveals issues.

---

## Task 7: Strip labels/POIs for landing drone mode

The cinematic landing should show a clean aerial view without text clutter. Use Mapbox Standard style config slots to hide labels during drone mode.

### Add label control to `DroneLanding.tsx`:

```typescript
export function startDroneMode(
  map: mapboxgl.Map,
  config: DroneConfig = DEFAULT_CONFIG,
): () => void {
  // ... existing code ...

  // Strip labels for clean cinematic view
  map.setConfigProperty("basemap", "showPointOfInterestLabels", false);
  map.setConfigProperty("basemap", "showTransitLabels", false);
  map.setConfigProperty("basemap", "showPlaceLabels", false);
  map.setConfigProperty("basemap", "showRoadLabels", false);

  // ... rest of drone mode ...
}
```

### Restore labels when exiting drone mode:

```typescript
export function stopDroneMode(
  map: mapboxgl.Map,
  targetBounds: mapboxgl.LngLatBounds,
): void {
  // Restore labels
  map.setConfigProperty("basemap", "showPointOfInterestLabels", true);
  map.setConfigProperty("basemap", "showTransitLabels", true);
  map.setConfigProperty("basemap", "showPlaceLabels", true);
  map.setConfigProperty("basemap", "showRoadLabels", true);

  map.fitBounds(targetBounds, {
    padding: 60,
    maxZoom: 14,
    pitch: 60,
    bearing: -30,
    duration: 2500,
    essential: true,
  });
}
```

**Files touched:** `app/components/map/DroneLanding.tsx`

---

## Task 8: Test all 3D and cinematic features

1. Run `pnpm dev`
2. **Landing**: verify the map renders in Mapbox Standard style with dawn lighting (warm golden tones on buildings), steep pitch, slow bearing rotation, no labels
3. **3D terrain**: verify hills/elevation are visible when tilting the map
4. **3D buildings**: verify buildings are extruded in the Standard style
5. **Dawn lighting**: verify warm golden tones — NOT bright daylight, NOT dark night
6. **Transition**: after submitting a query, the map should fly from aerial to results bounds with a smooth camera movement
7. **Glow markers**: verify they render correctly on the 3D terrain
8. **Overlays**: toggle crime/flood overlays, verify they drape over terrain
9. **Walking paths**: verify dashed lines still look correct
10. **Listing popover**: click "View Full Listing" in the detail panel, verify all property data renders correctly
11. **Popover close**: click backdrop or X to close, verify animation
12. Run `pnpm build` — must succeed

---

## Completion checklist

- [ ] `MapView.tsx` uses Mapbox Standard style with 3D terrain and dawn lighting
- [ ] Dawn lighting set via `map.setConfigProperty('basemap', 'lightPreset', 'dawn')` on every map init
- [ ] Map initializes with `pitch: 60`, `bearing: -30`
- [ ] `DroneLanding.tsx` — drone camera controller with `startDroneMode()` and `stopDroneMode()`
- [ ] Drone mode strips labels for clean aerial view, restores them on exit
- [ ] `MapView` exposes `onMapReady` prop for external map control
- [ ] `ListingPopover.tsx` — Zillow-style property details with price, stats, description, valuation, AI summary
- [ ] "View Full Listing" button added to `DetailPanel`
- [ ] Glow markers, overlays, and walking paths verified on 3D terrain
- [ ] `pnpm build` succeeds
- [ ] Commit with: `feat(map): add 3D terrain with dawn lighting, drone camera, and listing popover`

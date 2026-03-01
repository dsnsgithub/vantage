# Phase 3 — Person B (Map + Visualization)

**Branch:** `phase-3/person-b`
**Role:** Build the property detail panel with radar chart, reasoning display, and Street View photo. Upgrade map markers from plain circles to soft halo markers with pulse animation on the top pick.
**Time budget:** ~5-6 hours
**Depends on:** Phase 2 merged (MapView with basic markers working, AgentResponse available)

Read `AGENTS.md` at the project root before starting. Follow all coding conventions listed there.

---

## Pre-flight

```bash
git checkout main && git pull
git checkout -b phase-3/person-b
```

---

## Task 1: Implement `app/components/detail/DetailPanel.tsx`

Replace the Phase 1 shell. This panel slides in from the right when a property is selected and shows the deep-dive view.

### Layout (top to bottom):
1. **Header**: property address, price, beds/baths/sqft, close button
2. **Radar chart**: the 8-dimension spider chart (uses `RadarChart` component)
3. **AI reasoning**: the LLM's natural-language explanation paragraph
4. **Street View photo**: the image the AI analyzed (uses `StreetViewPhoto` component)
5. **Score breakdown**: individual dimension scores as labeled bars or badges

### Behavior:
- Slides in from the right edge of the screen, overlaying part of the map
- Has a close button (X) that calls `onClose`
- Clicking a radar chart dimension calls `onToggleOverlay(dimension)` — this will be wired in Phase 4 for toggling map overlays
- Scrollable if content exceeds viewport height

### Styling:
- Width: `w-[420px]` or `max-w-md`
- Background: warm translucent panel (`bg-[rgba(255,248,235,0.92)] backdrop-blur-2xl`)
- Subtle left border: `border-l border-[rgba(119,100,71,0.14)]`
- Position: `fixed right-0 top-0 h-full z-20`
- Slide animation: use Framer Motion's `AnimatePresence` and `motion.div` with `initial={{ x: "100%" }}` `animate={{ x: 0 }}` `exit={{ x: "100%" }}`

### Structure:
```tsx
"use client";

import { motion, AnimatePresence } from "framer-motion";
import type { ScoredProperty } from "@/lib/types";
import { RadarChart } from "./RadarChart";
import { StreetViewPhoto } from "./StreetViewPhoto";

export interface DetailPanelProps {
  property: ScoredProperty | null;
  onClose?: () => void;
  onToggleOverlay?: (dimension: string) => void;
}

export function DetailPanel({ property, onClose, onToggleOverlay }: DetailPanelProps) {
  return (
    <AnimatePresence>
      {property && (
        <motion.div
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ type: "spring", damping: 25, stiffness: 200 }}
          className="fixed right-0 top-0 z-20 flex h-full w-[420px] flex-col overflow-y-auto border-l border-[rgba(119,100,71,0.14)] bg-[rgba(255,248,235,0.92)] backdrop-blur-2xl"
        >
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute right-4 top-4 z-10 rounded-full p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[rgba(119,100,71,0.1)] hover:text-[var(--text-primary)]"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>

          {/* Header */}
          <div className="border-b border-[rgba(119,100,71,0.1)] px-6 pb-4 pt-6">
            <h2 className="text-xl font-semibold">{property.property.address}</h2>
            <div className="mt-1 flex gap-3 text-sm text-[var(--text-secondary)]">
              <span className="font-medium text-[var(--text-primary)]">
                ${property.property.price.toLocaleString()}
              </span>
              <span>{property.property.beds}bd / {property.property.baths}ba</span>
              <span>{property.property.sqft.toLocaleString()} sqft</span>
            </div>
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-sm font-medium">
              Score: {property.overall_score}/10
            </div>
          </div>

          {/* Radar Chart */}
          <div className="border-b border-[rgba(119,100,71,0.1)] px-6 py-5">
            <RadarChart
              scores={property.dimension_scores}
              onDimensionClick={onToggleOverlay}
            />
          </div>

          {/* AI Reasoning */}
          <div className="border-b border-[rgba(119,100,71,0.1)] px-6 py-5">
            <h3 className="mb-2 text-sm font-medium text-[var(--text-muted)] uppercase tracking-wide">AI Analysis</h3>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {property.ai_summary}
            </p>
          </div>

          {/* Street View Photo */}
          {property.streetscape.image_url && (
            <div className="border-b border-[rgba(119,100,71,0.1)] px-6 py-5">
              <h3 className="mb-2 text-sm font-medium text-[var(--text-muted)] uppercase tracking-wide">Street View</h3>
              <StreetViewPhoto
                imageUrl={property.streetscape.image_url}
                alt={`Street view of ${property.property.address}`}
              />
            </div>
          )}

          {/* Dimension Score Breakdown */}
          <div className="px-6 py-5">
            <h3 className="mb-3 text-sm font-medium text-[var(--text-muted)] uppercase tracking-wide">Score Breakdown</h3>
            <div className="space-y-2">
              {/* Render a bar for each dimension — see implementation below */}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
```

### Dimension score bars:

For each dimension in `property.dimension_scores`, render a labeled horizontal bar:

```tsx
const DIMENSION_LABELS: Record<string, string> = {
  transit: "Transit",
  walkability: "Walkability",
  schools: "Schools",
  safety: "Safety",
  noise: "Noise",
  greenness: "Greenness",
  financial_health: "Financial Health",
  climate_risk: "Climate Risk",
};

{Object.entries(property.dimension_scores).map(([key, value]) => (
  <button
    key={key}
    onClick={() => onToggleOverlay?.(key)}
    className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-[rgba(119,100,71,0.06)]"
  >
    <span className="w-28 shrink-0 text-xs text-[var(--text-muted)]">
      {DIMENSION_LABELS[key] ?? key}
    </span>
    <div className="h-2 flex-1 overflow-hidden rounded-full bg-[rgba(119,100,71,0.08)]">
      <div
        className="h-full rounded-full transition-all"
        style={{
          width: `${(value / 10) * 100}%`,
          backgroundColor: value >= 7.5 ? "rgb(111,143,108)" : value >= 5 ? "rgb(192,145,79)" : "rgb(185,114,91)",
        }}
      />
    </div>
    <span className="w-8 text-right text-xs font-medium">{value}</span>
  </button>
))}
```

**Files touched:** `app/components/detail/DetailPanel.tsx`

---

## Task 2: Implement `app/components/detail/RadarChart.tsx`

Replace the Phase 1 shell. Use Recharts to render a radar/spider chart of the 8 dimension scores.

### Behavior:
- Accepts `scores: DimensionScores` and renders the radar chart
- Accepts `onDimensionClick` — when a chart label is clicked, call this callback with the dimension key
- Chart should feel warm and calm — use muted sage fill, subtle grid lines

### Implementation with Recharts:

```tsx
"use client";

import {
  Radar,
  RadarChart as RechartsRadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
} from "recharts";
import type { DimensionScores } from "@/lib/types";

export interface RadarChartProps {
  scores: DimensionScores;
  onDimensionClick?: (dimension: string) => void;
}

const LABELS: Record<string, string> = {
  transit: "Transit",
  walkability: "Walkability",
  schools: "Schools",
  safety: "Safety",
  noise: "Noise",
  greenness: "Greenness",
  financial_health: "Financial",
  climate_risk: "Climate",
};

export function RadarChart({ scores, onDimensionClick }: RadarChartProps) {
  const data = Object.entries(scores).map(([key, value]) => ({
    dimension: key,
    label: LABELS[key] ?? key,
    score: value,
  }));

  const handleClick = (payload: { dimension?: string }) => {
    if (payload?.dimension && onDimensionClick) {
      onDimensionClick(payload.dimension);
    }
  };

  return (
    <ResponsiveContainer width="100%" height={260}>
      <RechartsRadarChart cx="50%" cy="50%" outerRadius="75%" data={data}>
        <PolarGrid stroke="rgba(119,100,71,0.15)" />
        <PolarAngleAxis
          dataKey="label"
          tick={{ fill: "var(--text-muted)", fontSize: 11 }}
          onClick={(_: unknown, index: number) => handleClick(data[index])}
          style={{ cursor: "pointer" }}
        />
        <PolarRadiusAxis
          angle={90}
          domain={[0, 10]}
          tick={{ fontSize: 9, fill: "var(--text-muted)" }}
          axisLine={false}
        />
        <Radar
          name="Score"
          dataKey="score"
          stroke="rgb(111,143,108)"
          fill="rgba(111,143,108,0.25)"
          strokeWidth={2}
        />
      </RechartsRadarChart>
    </ResponsiveContainer>
  );
}
```

Note: The `onClick` on `PolarAngleAxis` may not be natively supported in all Recharts versions. If it doesn't work, make the dimension labels clickable via the score breakdown bars in `DetailPanel` instead (which already has the `onToggleOverlay` handler).

**Files touched:** `app/components/detail/RadarChart.tsx`

---

## Task 3: Implement `app/components/detail/StreetViewPhoto.tsx`

Replace the Phase 1 shell. Displays the Google Street View image the AI analyzed.

### Behavior:
- Accepts `imageUrl: string` and `alt?: string`
- Renders an `<img>` tag with rounded corners and a subtle border
- Handles loading and error states gracefully
- If `imageUrl` is empty, render nothing

### Implementation:

```tsx
"use client";

import { useState } from "react";

export interface StreetViewPhotoProps {
  imageUrl: string;
  alt?: string;
}

export function StreetViewPhoto({ imageUrl, alt }: StreetViewPhotoProps) {
  const [hasError, setHasError] = useState(false);

  if (!imageUrl || hasError) return null;

  return (
    <div className="overflow-hidden rounded-xl border border-[rgba(119,100,71,0.12)]">
      <img
        src={imageUrl}
        alt={alt ?? "Street View"}
        className="h-auto w-full object-cover"
        loading="lazy"
        onError={() => setHasError(true)}
      />
    </div>
  );
}
```

**Files touched:** `app/components/detail/StreetViewPhoto.tsx`

---

## Task 4: Upgrade markers to soft halo style — `app/components/map/GlowMarker.tsx`

Replace the Phase 1 shell. This creates a DOM element for halo-style map markers that replace the plain circles from Phase 2.

### Behavior:
- Export a function `createGlowMarkerElement(score, rank, isTopPick, isSelected)` that returns an `HTMLDivElement`
- The marker has two layers:
  1. **Outer halo**: a larger, semi-transparent circle that creates the soft glow effect
  2. **Inner dot**: a smaller solid circle with the rank number
- Halo color: sage (score >= 7.5), ochre (score >= 5), terracotta (< 5) — using muted warm tones that suit the cream theme
- The #1 pick has the `pulse-glow` CSS class for gentle animation
- Selected markers are slightly larger with a stronger border

### Implementation:

```typescript
import { GLOW_THRESHOLDS } from "@/lib/constants";

interface GlowColors {
  halo: string;
  core: string;
}

function getColors(score: number): GlowColors {
  if (score >= GLOW_THRESHOLDS.great) {
    return { halo: "rgba(111,143,108,0.28)", core: "rgb(111,143,108)" };
  }
  if (score >= GLOW_THRESHOLDS.decent) {
    return { halo: "rgba(192,145,79,0.28)", core: "rgb(192,145,79)" };
  }
  return { halo: "rgba(185,114,91,0.28)", core: "rgb(185,114,91)" };
}

export function createGlowMarkerElement(
  score: number,
  rank: number,
  isTopPick: boolean = false,
  isSelected: boolean = false
): HTMLDivElement {
  const { halo, core } = getColors(score);

  const wrapper = document.createElement("div");
  wrapper.style.position = "relative";
  wrapper.style.display = "flex";
  wrapper.style.alignItems = "center";
  wrapper.style.justifyContent = "center";
  wrapper.style.cursor = "pointer";

  const haloSize = isSelected ? 60 : 52;
  const haloEl = document.createElement("div");
  haloEl.style.position = "absolute";
  haloEl.style.width = `${haloSize}px`;
  haloEl.style.height = `${haloSize}px`;
  haloEl.style.borderRadius = "50%";
  haloEl.style.backgroundColor = halo;
  haloEl.style.transition = "all 0.3s ease";

  if (isTopPick) {
    haloEl.classList.add("pulse-glow");
  }

  const coreSize = isSelected ? 36 : 30;
  const coreEl = document.createElement("div");
  coreEl.style.position = "relative";
  coreEl.style.width = `${coreSize}px`;
  coreEl.style.height = `${coreSize}px`;
  coreEl.style.borderRadius = "50%";
  coreEl.style.backgroundColor = core;
  coreEl.style.display = "flex";
  coreEl.style.alignItems = "center";
  coreEl.style.justifyContent = "center";
  coreEl.style.color = "white";
  coreEl.style.fontWeight = "700";
  coreEl.style.fontSize = "13px";
  coreEl.style.border = isSelected
    ? "2.5px solid rgba(255,248,235,0.95)"
    : "2px solid rgba(255,248,235,0.6)";
  coreEl.style.transition = "all 0.2s ease";
  coreEl.textContent = String(rank);

  wrapper.appendChild(haloEl);
  wrapper.appendChild(coreEl);

  wrapper.style.width = `${haloSize}px`;
  wrapper.style.height = `${haloSize}px`;

  return wrapper;
}
```

**Files touched:** `app/components/map/GlowMarker.tsx`

---

## Task 5: Update `MapView.tsx` to use glow markers

Update the marker rendering logic in `MapView.tsx` to use `createGlowMarkerElement` from `GlowMarker.tsx` instead of the Phase 2 plain circle markers.

### Changes:
- Import `createGlowMarkerElement` instead of `createMarkerElement`
- When creating markers, pass `isTopPick: rank === 1` and `isSelected: property.property.id === selectedPropertyId`
- When `selectedPropertyId` changes, re-render the affected markers (swap old element for new one, or rebuild all markers if simpler)

**Files touched:** `app/components/map/MapView.tsx`

---

## Task 6: Wire the detail panel into the page

Person C owns `page.tsx`, but the detail panel needs to appear when a property is selected. Coordinate with Person C: the wiring should be in `page.tsx` (Person C's file), but you build the `DetailPanel` component itself.

For testing, create a temporary test page `app/test-detail/page.tsx`:

```tsx
"use client";

import { useState } from "react";
import { DetailPanel } from "@/app/components/detail/DetailPanel";
import type { ScoredProperty } from "@/lib/types";
import properties from "@/data/properties.json";

const mockProperty: ScoredProperty = {
  property: properties[0],
  overall_score: 8.2,
  dimension_scores: {
    transit: 6, walkability: 8, schools: 9, safety: 7,
    noise: 8, greenness: 7, financial_health: 6, climate_risk: 9,
  },
  streetscape: { greenness: 7, walkability: 8, aesthetic: 7, safety_feel: 7, reasoning: "Tree-lined residential street with good sidewalks.", image_url: "" },
  crime: { neighborhood: "Northwood", violent_crime_rate: 28, property_crime_rate: 1100, total_incidents: 45, vs_city_avg: "average", vs_national_avg: "well_below", safety_grade: "B" },
  climate: { flood_zone: "X", risk_level: "minimal", description: "Minimal flood risk." },
  nearby_amenities: [],
  valuation: { asking_price_per_sqft: 520, area_median_per_sqft: 540, percentile: 42, comparable_sales: [], assessment: "Priced in line with area comparables." },
  ai_summary: "Well-maintained Northwood home near top-rated schools with quiet streets, though transit access is limited.",
};

export default function TestDetail() {
  const [show, setShow] = useState(true);
  return (
    <div className="min-h-screen p-8">
      <button onClick={() => setShow(!show)} className="glass px-4 py-2 rounded-lg">
        Toggle Detail Panel
      </button>
      <DetailPanel property={show ? mockProperty : null} onClose={() => setShow(false)} />
    </div>
  );
}
```

Delete this test page before committing, or add it to `.gitignore`.

---

## Task 7: Verify build and visual quality

```bash
pnpm build
```

Check the following in the browser:
1. Detail panel slides in smoothly from the right
2. Radar chart renders all 8 dimensions with correct values
3. Score bars are correctly colored (sage/ochre/terracotta)
4. Street View photo loads (if image URL is available)
5. Close button dismisses the panel with a slide-out animation
6. Glow markers render on the map with halo effect
7. #1 marker pulses gently
8. Selected marker is visually distinct (larger halo + border)

---

## Completion checklist

- [ ] `DetailPanel.tsx` — slide-in panel with header, radar chart, reasoning, Street View photo, score breakdown
- [ ] `RadarChart.tsx` — Recharts radar/spider chart with 8 dimensions, sage fill, clickable labels
- [ ] `StreetViewPhoto.tsx` — image display with error handling
- [ ] `GlowMarker.tsx` — `createGlowMarkerElement()` with halo + core layers, sage/ochre/terracotta colors, pulse on #1
- [ ] `MapView.tsx` updated to use glow markers instead of plain circles
- [ ] Detail panel animation is smooth (Framer Motion spring)
- [ ] All visual elements match the cream/parchment theme
- [ ] `pnpm build` succeeds
- [ ] Commit with: `feat(detail): build detail panel with radar chart, glow markers, and Street View display`

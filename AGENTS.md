# AGENTS.md — Vantage

Read this file in full before starting any task. See `PRD.md` for the complete product vision.

## Project Overview

Vantage is a conversational AI homebuyer assistant for the IrvineHacks "Best Use of AI in Real Estate" track. Users describe their ideal living situation in natural language; a Gemini model cascade (2.5 Flash primary, 2.5 Pro fallback, local deterministic fallback) autonomously gathers data from 5+ real-world sources (Street View vision, FEMA flood, OSM amenities, crime stats, valuation comps), scores properties, and returns ranked results on a cinematic 3D Mapbox canvas with dawn lighting, at-a-glance overlays, and a Zillow-style listing popover.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router, `app/` directory) |
| Language | TypeScript (strict mode, no `any`) |
| Styling | Tailwind CSS v4 |
| Map | Mapbox GL JS (Standard style, 3D terrain, dawn lighting) |
| Charts | Recharts (radar/spider chart) |
| Animation | Framer Motion |
| LLM | Gemini 2.5 Flash / Pro cascade via Vercel AI SDK (`@ai-sdk/google`) |
| Package manager | pnpm |

## Directory Structure & File Ownership

```
vantage/
├── AGENTS.md                          # THIS FILE — shared agent instructions
├── PRD.md                             # Full product requirements
├── app/
│   ├── layout.tsx                     # SHARED — frozen after Phase 1
│   ├── page.tsx                       # Person C
│   ├── globals.css                    # SHARED — frozen after Phase 1
│   ├── api/
│   │   └── chat/
│   │       └── route.ts              # Person A
│   └── components/
│       ├── chat/                      # Person C
│       │   ├── ChatInput.tsx
│       │   ├── ChatMessage.tsx
│       │   ├── ChatSidebar.tsx
│       │   ├── StatusBar.tsx
│       │   └── PromptChips.tsx
│       ├── map/                       # Person B
│       │   ├── MapView.tsx
│       │   ├── PropertyMarker.tsx
│       │   ├── MapOverlays.tsx
│       │   ├── GlowMarker.tsx
│       │   └── DroneLanding.tsx       # Phase 5 — cinematic camera controller
│       ├── detail/                    # Person B
│       │   ├── DetailPanel.tsx
│       │   ├── RadarChart.tsx
│       │   ├── StreetViewPhoto.tsx
│       │   └── ListingPopover.tsx     # Phase 5 — Zillow-style listing sheet
│       └── ui/                        # SHARED — small primitives only
├── lib/
│   ├── types.ts                       # SHARED — frozen after Phase 1
│   ├── constants.ts                   # SHARED — frozen after Phase 1
│   ├── agent.ts                       # Person A
│   ├── model.ts                       # Person A — Phase 5 model cascade logic
│   └── tools/                         # Person A
│       ├── search-properties.ts
│       ├── analyze-streetscape.ts
│       ├── get-crime-stats.ts
│       ├── get-climate-risk.ts
│       ├── get-amenities.ts
│       └── get-valuation.ts
└── data/                              # SHARED — frozen after Phase 1
    ├── properties.json
    ├── comparable-sales.json
    └── crime-stats.json
```

### Ownership Rules

- **Person A (Backend + AI Agent)** owns: `app/api/`, `lib/tools/`, `lib/agent.ts`, `lib/model.ts`
- **Person B (Map + Visualization)** owns: `app/components/map/`, `app/components/detail/`
- **Person C (Chat UI + UX)** owns: `app/components/chat/`, `app/page.tsx`
- **SHARED** files (`lib/types.ts`, `lib/constants.ts`, `app/layout.tsx`, `app/globals.css`, `data/`) are established in Phase 1 and frozen. If you need to change a shared file, coordinate with the team first.

Do NOT create or edit files outside your ownership zone.

## Shared Type Contracts

All code must import types from `lib/types.ts`. Below are the canonical type shapes. Frontend and backend must agree on these exactly.

```typescript
// ── Property & Dataset Types ──

export interface Property {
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

export interface ComparableSale {
  address: string;
  lat: number;
  lng: number;
  sold_price: number;
  sold_date: string; // ISO date
  sqft: number;
  beds: number;
  baths: number;
}

export interface CrimeZone {
  zone_name: string;
  zone_polygon: [number, number][]; // [lat, lng] rings
  violent_crime_rate_per_100k: number;
  property_crime_rate_per_100k: number;
  total_incidents_2024: number;
  comparison_to_city_avg: "below" | "average" | "above";
  comparison_to_national_avg: "well_below" | "below" | "average" | "above";
}

// ── Tool Input/Output Types ──

export interface SearchPropertiesInput {
  location: string;
  max_price?: number;
  min_beds?: number;
  property_type?: string;
}

export interface StreetscapeResult {
  greenness: number;       // 1-10
  walkability: number;     // 1-10
  aesthetic: number;       // 1-10
  safety_feel: number;     // 1-10
  reasoning: string;
  image_url: string;
}

export interface CrimeStatsResult {
  neighborhood: string;
  violent_crime_rate: number;
  property_crime_rate: number;
  total_incidents: number;
  vs_city_avg: string;
  vs_national_avg: string;
  safety_grade: "A" | "B" | "C" | "D" | "F";
}

export interface ClimateRiskResult {
  flood_zone: string;
  risk_level: "minimal" | "moderate" | "high";
  description: string;
}

export interface AmenityResult {
  type: string;
  name: string;
  lat: number;
  lng: number;
  distance_meters: number;
}

export interface ValuationResult {
  asking_price_per_sqft: number;
  area_median_per_sqft: number;
  percentile: number;
  comparable_sales: ComparableSale[];
  assessment: string;
}

// ── Agent Response Types (API → Frontend contract) ──

export interface ScoredProperty {
  property: Property;
  overall_score: number;           // 1-10
  dimension_scores: DimensionScores;
  streetscape: StreetscapeResult;
  crime: CrimeStatsResult;
  climate: ClimateRiskResult;
  nearby_amenities: AmenityResult[];
  valuation: ValuationResult;
  ai_summary: string;              // 1-sentence summary for sidebar card
}

export interface DimensionScores {
  transit: number;
  walkability: number;
  schools: number;
  safety: number;       // composite: streetscape.safety_feel + crime grade
  noise: number;
  greenness: number;
  financial_health: number;
  climate_risk: number;
}

export interface PreferenceChip {
  label: string;            // e.g. "Low Crime", "Good Schools"
  score: "high" | "medium" | "low";
  dimension: keyof DimensionScores;
}

export interface AgentResponse {
  ranked_properties: ScoredProperty[];
  preference_chips: PreferenceChip[];
  default_amenity_overlays: string[]; // amenity types to show on map by default
  reasoning: string;                  // full LLM reasoning paragraph
}

// ── Chat Message Types ──

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  agent_response?: AgentResponse; // present when assistant returns results
  timestamp: number;
}

export type StreamingStatus =
  | "searching_properties"
  | "analyzing_streetscapes"
  | "checking_crime"
  | "checking_flood_zones"
  | "finding_amenities"
  | "comparing_valuations"
  | "generating_response";
```

## API Contract

### `POST /api/chat`

**Request body:**
```json
{
  "messages": [
    { "role": "user", "content": "quiet family home near good schools in Irvine under 800k" }
  ]
}
```

**Response:** Server-Sent Events (SSE) stream with two event types:

1. **Status events** (for the streaming status bar):
```
data: {"type":"status","status":"analyzing_streetscapes"}
```

2. **Result event** (final structured response):
```
data: {"type":"result","data":<AgentResponse>}
```

3. **Text events** (streamed LLM prose for multi-turn follow-ups):
```
data: {"type":"text","content":"Based on your preferences..."}
```

Person A produces this stream. Person C consumes it. Person B reads `AgentResponse` from Person C's state to render map/detail.

## Coding Conventions

### TypeScript
- Strict mode. No `any`, no `@ts-ignore`.
- Named exports only (no default exports except Next.js pages/routes where required).
- Import types from `@/lib/types` using the `@/` path alias.
- Prefer `interface` over `type` for object shapes.

### React Components
- Functional components only. No class components.
- File name = component name in PascalCase (e.g., `ChatInput.tsx` exports `ChatInput`).
- Props interfaces named `<ComponentName>Props`.
- Use `"use client"` directive only when the component needs browser APIs, state, or effects. Keep server components as the default.
- Co-locate hooks in the same file unless reused across ownership zones.

### Styling
- Tailwind CSS for all styling. No CSS modules, no styled-components, no inline style objects.
- Use `globals.css` for shared CSS variables and base utilities only.
- Cream / parchment theme is the only theme. No dark mode toggle.
- Warm translucent panel pattern: `bg-[rgba(255,248,235,0.78)] backdrop-blur-xl border border-[rgba(120,102,76,0.16)] rounded-2xl`.

### Files & Imports
- Use the `@/` path alias for all imports (`@/lib/types`, `@/app/components/map/MapView`).
- One component per file.
- Keep files under 300 lines. Extract helpers into separate files if needed.

### Error Handling
- All API calls (FEMA, Overpass, Street View) must have try/catch with graceful fallbacks.
- Never let an external API failure crash the agent loop. Return partial results.
- Log errors to console with `[tool-name]` prefix for debugging.

### Git
- Branch naming: prefer descriptive phase/task branches in the form `phase-N/<task-slug>` (e.g., `phase-6/api_hardening_and_caching`). The older `phase-N/person-{a,b,c}` format is still acceptable for strictly person-scoped work.
- Conventional commits: `feat(scope): description`, `fix(scope): description`.
- Scopes: `tools`, `agent`, `chat`, `map`, `detail`, `data`, `types`, `config`.
- Commit frequently in small, reversible checkpoints. Prefer one logical change per commit.
- Do not modify files outside your ownership zone on your branch.

## Merge Order Per Phase

1. Person A merges first (backend is the foundation).
2. Person B merges second (map/viz depends on backend types).
3. Person C merges last (UI wires into backend + map).
4. All 3 debug together before tagging `phase-N-complete`.

## Phase Summary

| Phase | Goal | Person A | Person B | Person C |
|-------|------|----------|----------|----------|
| 1 — Foundation | Shared contracts, deps, datasets, skeleton | Install deps, `lib/types.ts`, `lib/constants.ts`, folder scaffold | Mock datasets (`data/*.json`) | Cream map-inspired theme CSS, `layout.tsx`, empty component shells |
| 2 — Core Pipeline | End-to-end chat → agent → map pins | `/api/chat` route, all 6 tools, `lib/agent.ts`, streaming | Mapbox traditional-style map, basic markers, click handler | Chat landing page, sidebar, status bar, SSE client |
| 3 — Rich Viz | Premium look, detail panel, glow effects | Refine streaming format, error handling, caching | Detail panel, radar chart, glow markers, pulse | Chat→split-view transition, result cards, preference chips |
| 4 — Overlays & Polish | Feature-complete | Multi-turn conversation handling | Flood/crime/amenity overlays, walking paths | Loading skeletons, responsive, transition polish |
| 5 — Cinematic + Resilience | Demo-wow features, model reliability | Model cascade (`lib/model.ts`), token optimization, env config | 3D terrain + Standard style + dawn lighting, drone camera, listing popover | Cinematic drone-pan landing, immersive loading state, transition polish |
| 6 — Demo Prep | Stable demo | All together: integration test, edge cases, rehearse | | |

## Environment Variables

Create a `.env.local` (git-ignored) with:

```
GOOGLE_GENERATIVE_AI_API_KEY=<Gemini API key>
GOOGLE_STREET_VIEW_API_KEY=<Street View key>
NEXT_PUBLIC_MAPBOX_TOKEN=<Mapbox public token>
VANTAGE_MODEL_PREFERENCE=auto          # auto | flash | pro (default: auto = cascade)
```

Person A needs Gemini + Street View keys. Person B needs the Mapbox token. All keys go in `.env.local` — never commit secrets.

`VANTAGE_MODEL_PREFERENCE` controls which LLM model is used:
- `auto` (default): Cascade — tries Gemini 2.5 Flash first, falls back to 2.5 Pro on 429/timeout, then to local deterministic agent.
- `flash`: Force Gemini 2.5 Flash only.
- `pro`: Force Gemini 2.5 Pro only (for demos where quality matters).

## Map Configuration

All map instances **must** use the Mapbox Standard style with dawn lighting. The constants in `lib/constants.ts` enforce this:

```typescript
export const MAP_STYLE = "mapbox://styles/mapbox/standard";
export const MAP_LIGHT_PRESET = "dawn";  // mandatory — matches cream palette
export const MAP_PITCH = 60;
export const MAP_BEARING = -30;
```

After creating a map, always call:
```typescript
map.setConfigProperty('basemap', 'lightPreset', MAP_LIGHT_PRESET);
```

Never use `day`, `dusk`, or `night` presets — they break the warm cream visual identity.

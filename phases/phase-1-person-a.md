# Phase 1 — Person A (Backend + AI Agent)

**Branch:** `phase-1/person-a`
**Role:** Project foundation — install dependencies, define shared types, create folder skeleton.
**Time budget:** ~3 hours

Read `AGENTS.md` at the project root before starting. Follow all coding conventions listed there.

---

## Pre-flight

```bash
git checkout -b phase-1/person-a
```

---

## Task 1: Install all project dependencies

Run the following with pnpm. These are the packages the entire team needs:

```bash
# AI / LLM
pnpm add ai @ai-sdk/google

# Map
pnpm add mapbox-gl
pnpm add -D @types/mapbox-gl

# Charts
pnpm add recharts

# Animation
pnpm add framer-motion

# Utilities (for point-in-polygon in crime tool, unique IDs)
pnpm add @turf/boolean-point-in-polygon @turf/helpers nanoid
pnpm add -D @types/geojson
```

After install, verify `pnpm dev` still runs without errors.

**Files touched:** `package.json`, `pnpm-lock.yaml`

---

## Task 2: Create `lib/types.ts`

Create the file `lib/types.ts` with every type defined in the "Shared Type Contracts" section of `AGENTS.md`. Copy them exactly — this is the single source of truth that all 3 people import from.

The file must export these types (all as named exports):

- `Property`
- `ComparableSale`
- `CrimeZone`
- `SearchPropertiesInput`
- `StreetscapeResult`
- `CrimeStatsResult`
- `ClimateRiskResult`
- `AmenityResult`
- `ValuationResult`
- `ScoredProperty`
- `DimensionScores`
- `PreferenceChip`
- `AgentResponse`
- `ChatMessage`
- `StreamingStatus`

**Files touched:** `lib/types.ts`

---

## Task 3: Create `lib/constants.ts`

Create `lib/constants.ts` with shared configuration constants. All values that multiple files reference should live here.

```typescript
// Irvine, CA center coordinates
export const IRVINE_CENTER = { lat: 33.6846, lng: -117.8265 } as const;

// Default map config
export const MAP_DEFAULT_ZOOM = 12;
export const MAP_STYLE = "mapbox://styles/mapbox/streets-v12";

// API endpoints
export const FEMA_NFHL_URL =
  "https://hazards.fema.gov/gis/nfhl/rest/services/public/NFHL/MapServer/28/query";
export const OVERPASS_API_URL = "https://overpass-api.de/api/interpreter";
export const STREET_VIEW_BASE_URL =
  "https://maps.googleapis.com/maps/api/streetview";

// Tool defaults
export const DEFAULT_AMENITY_RADIUS_METERS = 2000;
export const VALUATION_COMP_RADIUS_MILES = 1;

// Scoring
export const SCORE_MIN = 1;
export const SCORE_MAX = 10;

// Streaming status labels (maps StreamingStatus enum to display text)
export const STATUS_LABELS: Record<string, string> = {
  searching_properties: "Searching properties...",
  analyzing_streetscapes: "Analyzing streetscapes...",
  checking_crime: "Checking crime statistics...",
  checking_flood_zones: "Checking flood zones...",
  finding_amenities: "Finding nearby amenities...",
  comparing_valuations: "Comparing valuations...",
  generating_response: "Generating recommendations...",
};

// Glow color thresholds
export const GLOW_THRESHOLDS = {
  great: 7.5, // score >= 7.5 → green glow
  decent: 5,  // score >= 5   → amber glow
                // score < 5    → red glow
} as const;

// Prompt suggestion chips for the landing page
export const PROMPT_SUGGESTIONS = [
  "Quiet family home near good schools in Irvine under $800k",
  "Walkable studio near transit, I bike everywhere",
  "Low-risk investment property with strong rental potential",
] as const;
```

**Files touched:** `lib/constants.ts`

---

## Task 4: Create folder skeleton with placeholder files

Create all directories and empty placeholder files so that Person B and Person C can import from them without errors during Phase 2.

### Directories to create:
```
app/api/chat/
app/components/chat/
app/components/map/
app/components/detail/
app/components/ui/
lib/tools/
data/
```

### Placeholder files to create:

Each tool file in `lib/tools/` should export a stub function that matches the expected signature but just throws "not implemented". This lets Person B's dataset work and Person C's imports compile.

**`lib/tools/search-properties.ts`**
```typescript
import type { Property, SearchPropertiesInput } from "@/lib/types";

export async function searchProperties(
  input: SearchPropertiesInput
): Promise<Property[]> {
  throw new Error("[search-properties] Not implemented — Phase 2");
}
```

**`lib/tools/analyze-streetscape.ts`**
```typescript
import type { StreetscapeResult } from "@/lib/types";

export async function analyzeStreetscape(
  lat: number,
  lng: number
): Promise<StreetscapeResult> {
  throw new Error("[analyze-streetscape] Not implemented — Phase 2");
}
```

**`lib/tools/get-crime-stats.ts`**
```typescript
import type { CrimeStatsResult } from "@/lib/types";

export async function getCrimeStats(
  lat: number,
  lng: number
): Promise<CrimeStatsResult> {
  throw new Error("[get-crime-stats] Not implemented — Phase 2");
}
```

**`lib/tools/get-climate-risk.ts`**
```typescript
import type { ClimateRiskResult } from "@/lib/types";

export async function getClimateRisk(
  lat: number,
  lng: number
): Promise<ClimateRiskResult> {
  throw new Error("[get-climate-risk] Not implemented — Phase 2");
}
```

**`lib/tools/get-amenities.ts`**
```typescript
import type { AmenityResult } from "@/lib/types";

export async function getAmenities(
  lat: number,
  lng: number,
  types: string[],
  radiusMeters: number
): Promise<AmenityResult[]> {
  throw new Error("[get-amenities] Not implemented — Phase 2");
}
```

**`lib/tools/get-valuation.ts`**
```typescript
import type { ValuationResult } from "@/lib/types";

export async function getValuation(
  propertyId: string
): Promise<ValuationResult> {
  throw new Error("[get-valuation] Not implemented — Phase 2");
}
```

**`lib/agent.ts`** (stub)
```typescript
export async function runAgent() {
  throw new Error("[agent] Not implemented — Phase 2");
}
```

**Files touched:** All files listed above.

---

## Task 5: Create `.env.local.example`

Create a `.env.local.example` file at the project root (this IS committed to git, unlike `.env.local`):

```
# Gemini API key (Google AI Studio)
GOOGLE_GENERATIVE_AI_API_KEY=

# Google Street View Static API key
GOOGLE_STREET_VIEW_API_KEY=

# Mapbox public access token
NEXT_PUBLIC_MAPBOX_TOKEN=
```

Also verify that `.gitignore` already includes `.env*.local`. The default Next.js gitignore should have it, but confirm.

**Files touched:** `.env.local.example`

---

## Task 6: Verify everything compiles

Run:
```bash
pnpm build
```

Fix any TypeScript errors. The build should succeed with zero errors. It's fine if the app shows the default Next.js page — Person C will replace it.

---

## Completion checklist

- [ ] All dependencies installed and `pnpm dev` runs
- [ ] `lib/types.ts` exports all 15 types from AGENTS.md
- [ ] `lib/constants.ts` exports all shared constants
- [ ] All tool stub files exist in `lib/tools/` with correct signatures
- [ ] `lib/agent.ts` stub exists
- [ ] `app/api/chat/` directory exists
- [ ] All component directories exist (`chat/`, `map/`, `detail/`, `ui/`)
- [ ] `.env.local.example` created
- [ ] `pnpm build` succeeds with zero errors
- [ ] Commit with: `feat(config): install deps, define shared types, scaffold folders`

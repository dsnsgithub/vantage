# Phase 2 — Person A (Backend + AI Agent)

**Branch:** `phase-2/person-a`
**Role:** Build the entire backend — API route, Gemini agent orchestration, all 6 tool implementations, streaming.
**Time budget:** ~5-6 hours
**Depends on:** Phase 1 merged (types, constants, datasets all available)

Make frequent small commits as you go so backend integration points are easy to revert independently.

Read `AGENTS.md` at the project root before starting. Follow all coding conventions listed there.

---

## Pre-flight

```bash
git checkout main && git pull
git checkout -b phase-2/person-a
```

Verify `.env.local` exists with your keys:
```
GOOGLE_GENERATIVE_AI_API_KEY=<your key>
GOOGLE_STREET_VIEW_API_KEY=<your key>
```

---

## Task 1: Implement `lib/tools/search-properties.ts`

Replace the Phase 1 stub. This tool filters `data/properties.json` based on the agent's search criteria.

### Behavior:
- Load `data/properties.json` (import it statically or read with `fs` at module level)
- Filter by `location` (case-insensitive substring match on `address` — all are in Irvine so this is lenient)
- Filter by `max_price` if provided (keep properties where `price <= max_price`)
- Filter by `min_beds` if provided (keep properties where `beds >= min_beds`)
- Filter by `property_type` if provided (exact match)
- Return the filtered array. If no filters match, return all properties (the agent asked for too-specific criteria; let it see everything).
- Cap results at 12 properties max to keep agent context manageable.

### Signature:
```typescript
import type { Property, SearchPropertiesInput } from "@/lib/types";

export async function searchProperties(
  input: SearchPropertiesInput
): Promise<Property[]> {
  // ...
}
```

**Files touched:** `lib/tools/search-properties.ts`

---

## Task 2: Implement `lib/tools/analyze-streetscape.ts`

This tool fetches a Google Street View image and returns the URL. The actual vision analysis is done by Gemini in the agent loop (Gemini will see the image URL in the tool result and analyze it as part of its reasoning). In Phase 2, just return the image URL and placeholder scores. We construct the real vision call inside the agent system prompt.

### Behavior:
- Build the Street View Static API URL: `https://maps.googleapis.com/maps/api/streetview?size=640x480&location={lat},{lng}&key={GOOGLE_STREET_VIEW_API_KEY}`
- Verify the image exists by making a HEAD request. If the API returns an error or no image, return fallback scores with a note.
- Return the image URL so the frontend can display it and the agent can reference it.

### Signature and return:
```typescript
import type { StreetscapeResult } from "@/lib/types";
import { STREET_VIEW_BASE_URL } from "@/lib/constants";

export async function analyzeStreetscape(
  lat: number,
  lng: number
): Promise<{ image_url: string }> {
  const apiKey = process.env.GOOGLE_STREET_VIEW_API_KEY;
  const imageUrl = `${STREET_VIEW_BASE_URL}?size=640x480&location=${lat},${lng}&key=${apiKey}`;

  try {
    const res = await fetch(imageUrl, { method: "HEAD" });
    if (!res.ok) {
      console.error(`[analyze-streetscape] Street View returned ${res.status}`);
      return { image_url: "" };
    }
    return { image_url: imageUrl };
  } catch (err) {
    console.error("[analyze-streetscape] Failed to fetch Street View:", err);
    return { image_url: "" };
  }
}
```

Note: The full `StreetscapeResult` (with greenness, walkability, etc.) is produced by the Gemini agent itself when it receives this image URL. The tool's job is only to supply the image. The agent's system prompt tells Gemini to analyze the image and produce those scores. See Task 7 for the system prompt.

**Files touched:** `lib/tools/analyze-streetscape.ts`

---

## Task 3: Implement `lib/tools/get-crime-stats.ts`

### Behavior:
- Load `data/crime-stats.json`
- Find which zone's polygon contains the given `[lat, lng]` using `@turf/boolean-point-in-polygon`
- If the point is inside a zone, return that zone's crime stats
- If no zone matches (point outside all polygons), return stats for the nearest zone or a city-wide average fallback
- Compute `safety_grade` from the combined crime rate:
  - violent + property < 600 → "A"
  - < 1200 → "B"
  - < 2000 → "C"
  - < 3000 → "D"
  - >= 3000 → "F"

### Signature:
```typescript
import type { CrimeStatsResult, CrimeZone } from "@/lib/types";
import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import { point, polygon } from "@turf/helpers";

export async function getCrimeStats(
  lat: number,
  lng: number
): Promise<CrimeStatsResult> {
  // Load crime zones from data/crime-stats.json
  // For each zone, create a Turf polygon and test point-in-polygon
  // Return the matching zone's stats as CrimeStatsResult
}
```

Important: Turf's `polygon` expects coordinates as `[lng, lat]` (GeoJSON convention), NOT `[lat, lng]`. Make sure to swap when converting from our data format.

**Files touched:** `lib/tools/get-crime-stats.ts`

---

## Task 4: Implement `lib/tools/get-climate-risk.ts`

### Behavior:
- Query the FEMA NFHL REST API for the flood zone at the given coordinates
- API URL pattern:
  ```
  https://hazards.fema.gov/gis/nfhl/rest/services/public/NFHL/MapServer/28/query?
    geometry={lng},{lat}
    &geometryType=esriGeometryPoint
    &inSR=4326
    &spatialRel=esriSpatialRelIntersects
    &outFields=FLD_ZONE,ZONE_SUBTY
    &returnGeometry=false
    &f=json
  ```
- Parse the response. FEMA returns `features[0].attributes.FLD_ZONE` (e.g., "X", "A", "AE", "AH", "VE")
- Map flood zone codes to risk levels:
  - Zone X, Zone B, Zone C → `"minimal"` — "Minimal flood risk. Outside the 100-year floodplain."
  - Zone A, AE, AH, AO, AR → `"moderate"` to `"high"` — "Within the 100-year floodplain."
  - Zone V, VE → `"high"` — "Coastal high-hazard area."
  - If no features returned, assume `"minimal"` (FEMA has no data = likely not in a flood zone)
- Add a 5-second timeout. If FEMA is down, return a graceful fallback: `{ flood_zone: "Unknown", risk_level: "minimal", description: "Flood data temporarily unavailable." }`

### Signature:
```typescript
import type { ClimateRiskResult } from "@/lib/types";
import { FEMA_NFHL_URL } from "@/lib/constants";

export async function getClimateRisk(
  lat: number,
  lng: number
): Promise<ClimateRiskResult> {
  // ...
}
```

**Files touched:** `lib/tools/get-climate-risk.ts`

---

## Task 5: Implement `lib/tools/get-amenities.ts`

### Behavior:
- Build an Overpass API query for each amenity type within the given radius
- Map common type strings to Overpass tags:
  - `"school"` → `[amenity=school]`
  - `"library"` → `[amenity=library]`
  - `"park"` → `[leisure=park]`
  - `"playground"` → `[leisure=playground]`
  - `"bus_stop"` → `[highway=bus_stop]`
  - `"supermarket"` → `[shop=supermarket]`
  - `"restaurant"` → `[amenity=restaurant]`
  - `"cafe"` → `[amenity=cafe]`
  - `"hospital"` → `[amenity=hospital]`
  - `"kindergarten"` → `[amenity=kindergarten]`
  - `"childcare"` → `[amenity=childcare]`
  - `"bicycle_rental"` → `[amenity=bicycle_rental]`
  - `"bicycle_shop"` → `[shop=bicycle]`
  - `"fitness_centre"` → `[leisure=fitness_centre]`
  - `"sports_centre"` → `[leisure=sports_centre]`
  - `"marketplace"` → `[amenity=marketplace]`
  - `"fast_food"` → `[amenity=fast_food]`
  - For any unrecognized type, try `[amenity={type}]` as fallback
- Batch all types into a single Overpass query using the union syntax:
  ```
  [out:json][timeout:5];
  (
    node(around:{radius},{lat},{lng})[amenity=school];
    node(around:{radius},{lat},{lng})[leisure=park];
    ...
  );
  out body;
  ```
- Parse the response elements. For each element, extract `tags.name` (or "Unnamed" if missing), `lat`, `lon`, and compute `distance_meters` from the query center using the Haversine formula.
- Sort results by distance. Cap at 30 results total.
- Add a 5-second timeout. If Overpass is down, return an empty array.

### Signature:
```typescript
import type { AmenityResult } from "@/lib/types";
import { OVERPASS_API_URL, DEFAULT_AMENITY_RADIUS_METERS } from "@/lib/constants";

export async function getAmenities(
  lat: number,
  lng: number,
  types: string[],
  radiusMeters: number = DEFAULT_AMENITY_RADIUS_METERS
): Promise<AmenityResult[]> {
  // ...
}
```

Include a helper function to compute Haversine distance between two lat/lng pairs.

**Files touched:** `lib/tools/get-amenities.ts`

---

## Task 6: Implement `lib/tools/get-valuation.ts`

### Behavior:
- Load `data/properties.json` and `data/comparable-sales.json`
- Find the target property by `property_id`
- Find comparable sales within ~1 mile of the property (use Haversine or simple degree approximation: 0.015 degrees ≈ 1 mile)
- Compute:
  - `asking_price_per_sqft` = property.price / property.sqft
  - `area_median_per_sqft` = median of (comp.sold_price / comp.sqft) for all nearby comps
  - `percentile` = what percentile the asking price/sqft falls in among comps (0-100)
  - `assessment` = a text string:
    - If asking is >10% above median: "Priced above area median. May be overvalued."
    - If within ±10%: "Priced in line with area comparables."
    - If >10% below median: "Priced below area median. Potential value opportunity."
- Return top 5 closest comps in the `comparable_sales` array

### Signature:
```typescript
import type { ValuationResult } from "@/lib/types";

export async function getValuation(
  propertyId: string
): Promise<ValuationResult> {
  // ...
}
```

**Files touched:** `lib/tools/get-valuation.ts`

---

## Task 7: Build `lib/agent.ts` — Gemini agent orchestration

This is the core orchestration file. It wires up Gemini 3.1 Pro with tool definitions using the Vercel AI SDK.

### Setup pattern with Vercel AI SDK:
```typescript
import { generateText, tool } from "ai";
import { google } from "@ai-sdk/google";
import { z } from "zod";
// Import all tool implementations
import { searchProperties } from "@/lib/tools/search-properties";
import { analyzeStreetscape } from "@/lib/tools/analyze-streetscape";
import { getCrimeStats } from "@/lib/tools/get-crime-stats";
import { getClimateRisk } from "@/lib/tools/get-climate-risk";
import { getAmenities } from "@/lib/tools/get-amenities";
import { getValuation } from "@/lib/tools/get-valuation";
```

Note: You will also need to install `zod` if not already present:
```bash
pnpm add zod
```

### Tool definitions:

Define 6 tools using the Vercel AI SDK `tool()` helper. Each tool has a `description`, `parameters` (Zod schema), and an `execute` function.

```typescript
const tools = {
  search_properties: tool({
    description: "Search for properties matching the user's criteria in Irvine, CA. Call this first to get candidate properties.",
    parameters: z.object({
      location: z.string().describe("Location to search in, e.g. 'Irvine' or 'Northwood, Irvine'"),
      max_price: z.number().optional().describe("Maximum price in dollars"),
      min_beds: z.number().optional().describe("Minimum number of bedrooms"),
      property_type: z.string().optional().describe("Property type: single_family, condo, or townhouse"),
    }),
    execute: async (params) => searchProperties(params),
  }),

  analyze_streetscape: tool({
    description: "Get a Google Street View image for a location. You will analyze the image yourself to score greenness, walkability, aesthetic appeal, and safety feel (1-10 each). Call this for each top candidate property.",
    parameters: z.object({
      lat: z.number().describe("Latitude"),
      lng: z.number().describe("Longitude"),
    }),
    execute: async ({ lat, lng }) => analyzeStreetscape(lat, lng),
  }),

  get_crime_stats: tool({
    description: "Get crime statistics for the neighborhood containing the given coordinates. Returns violent and property crime rates, comparison to city and national averages, and a safety grade.",
    parameters: z.object({
      lat: z.number().describe("Latitude"),
      lng: z.number().describe("Longitude"),
    }),
    execute: async ({ lat, lng }) => getCrimeStats(lat, lng),
  }),

  get_climate_risk: tool({
    description: "Get flood zone and climate risk data from FEMA for the given coordinates.",
    parameters: z.object({
      lat: z.number().describe("Latitude"),
      lng: z.number().describe("Longitude"),
    }),
    execute: async ({ lat, lng }) => getClimateRisk(lat, lng),
  }),

  get_amenities: tool({
    description: "Search for nearby amenities of specified types within a radius. Choose amenity types based on what the user cares about. Examples: user mentions 'schools' → types=['school','library']; user mentions 'biking' → types=['bicycle_rental','bicycle_shop']; user mentions 'kids' → types=['school','playground','kindergarten','childcare']. Default: ['school','bus_stop','supermarket','park'].",
    parameters: z.object({
      lat: z.number().describe("Latitude"),
      lng: z.number().describe("Longitude"),
      types: z.array(z.string()).describe("Amenity types to search for"),
      radius_meters: z.number().default(2000).describe("Search radius in meters"),
    }),
    execute: async ({ lat, lng, types, radius_meters }) =>
      getAmenities(lat, lng, types, radius_meters),
  }),

  get_valuation: tool({
    description: "Get a price valuation assessment for a specific property by comparing it to recent comparable sales in the area.",
    parameters: z.object({
      property_id: z.string().describe("The property ID to assess"),
    }),
    execute: async ({ property_id }) => getValuation(property_id),
  }),
};
```

### System prompt:

Write a system prompt that instructs Gemini to:
1. Act as a real estate analyst assistant
2. When the user describes what they want, call `search_properties` first
3. For the top 5 candidate properties, call `analyze_streetscape`, `get_crime_stats`, `get_climate_risk`, `get_amenities`, and `get_valuation`
4. Reason about which amenity types to query based on the user's expressed interests
5. After gathering all data, produce a final JSON response matching the `AgentResponse` interface
6. Score each dimension 1-10 and compute an overall score
7. Generate a 1-sentence `ai_summary` for each property
8. Generate `preference_chips` based on what the user asked for
9. Set `default_amenity_overlays` to the amenity types that matter most to the user
10. When analyzing a streetscape image, score greenness, walkability, aesthetic, and safety_feel 1-10

The system prompt should end with an instruction to return the final answer as a JSON block wrapped in ```json``` fences so we can parse it.

### Agent runner function:

```typescript
import type { AgentResponse, ChatMessage } from "@/lib/types";

export async function runAgent(
  messages: { role: "user" | "assistant"; content: string }[],
  onStatus: (status: string) => void
): Promise<AgentResponse> {
  // Use generateText with maxSteps to allow multi-step tool calling
  // The onStepFinish callback can emit status events
  // Parse the final text response as JSON → AgentResponse
}
```

Use `generateText` from the Vercel AI SDK with `maxSteps: 10` (the agent may need multiple rounds of tool calls). Use the `onStepFinish` callback to detect which tool was just called and emit the corresponding status event via `onStatus`.

**Files touched:** `lib/agent.ts`

---

## Task 8: Build `app/api/chat/route.ts` — streaming API endpoint

This is the Next.js App Router route handler that receives chat messages and streams back results.

### Behavior:
1. Parse the request body: `{ messages: { role, content }[] }`
2. Create a `ReadableStream` for SSE
3. Call `runAgent(messages, onStatus)` where:
   - `onStatus` writes `data: {"type":"status","status":"<status_key>"}\n\n` to the stream
4. When the agent returns, write `data: {"type":"result","data":<AgentResponse JSON>}\n\n`
5. Close the stream
6. Return with headers: `Content-Type: text/event-stream`, `Cache-Control: no-cache`, `Connection: keep-alive`

### Pattern:
```typescript
import { NextRequest } from "next/server";
import { runAgent } from "@/lib/agent";

export async function POST(req: NextRequest) {
  const { messages } = await req.json();

  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();

      const sendEvent = (event: Record<string, unknown>) => {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
        );
      };

      try {
        const result = await runAgent(messages, (status) => {
          sendEvent({ type: "status", status });
        });

        sendEvent({ type: "result", data: result });
      } catch (err) {
        console.error("[api/chat] Agent error:", err);
        sendEvent({
          type: "error",
          message: "Something went wrong. Please try again.",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
```

### Testing:

Test with curl:
```bash
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"quiet family home near good schools in Irvine under 800k"}]}'
```

You should see SSE events streaming back: status events first, then a result event with the full `AgentResponse` JSON.

**Files touched:** `app/api/chat/route.ts`

---

## Task 9: End-to-end test

1. Run `pnpm dev`
2. Use curl or a REST client to POST to `/api/chat`
3. Verify:
   - Status events stream as each tool runs
   - All 6 tools execute without errors (check server console)
   - FEMA API returns flood data
   - Overpass API returns amenities
   - Street View URLs are valid (open one in browser)
   - Final `AgentResponse` JSON is valid and matches the type
   - Properties have scores, amenities, crime stats, etc.
4. Fix any errors before committing

---

## Completion checklist

- [ ] `lib/tools/search-properties.ts` — filters properties by criteria, caps at 12
- [ ] `lib/tools/analyze-streetscape.ts` — returns Street View image URL
- [ ] `lib/tools/get-crime-stats.ts` — point-in-polygon lookup, returns crime stats + safety grade
- [ ] `lib/tools/get-climate-risk.ts` — FEMA API query with timeout and fallback
- [ ] `lib/tools/get-amenities.ts` — Overpass API query with type mapping, batched, sorted by distance
- [ ] `lib/tools/get-valuation.ts` — comparable sales analysis, price-per-sqft percentile
- [ ] `lib/agent.ts` — Gemini 3.1 Pro with 6 tool definitions, system prompt, multi-step execution, status callbacks
- [ ] `app/api/chat/route.ts` — SSE streaming, status + result events, error handling
- [ ] `zod` package installed
- [ ] End-to-end curl test passes with valid `AgentResponse`
- [ ] `pnpm build` succeeds
- [ ] Commit with: `feat(agent): implement all 6 tools, Gemini agent, and streaming chat API`

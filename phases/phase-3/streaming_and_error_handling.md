# Phase 3 — Person A (Backend + AI Agent)

**Branch:** `phase-3/person-a`
**Role:** Harden the backend — add error handling and fallbacks to every tool, add a caching layer for external API calls, and refine the agent's structured response to give the frontend exactly what it needs for preference chips and default overlays.
**Time budget:** ~5-6 hours
**Depends on:** Phase 2 merged (all tools working, agent orchestration live)

Read `AGENTS.md` at the project root before starting. Follow all coding conventions listed there.

---

## Pre-flight

```bash
git checkout main && git pull
git checkout -b phase-3/person-a
```

---

## Task 1: Add a simple in-memory cache for external API calls

Create `lib/cache.ts` with a lightweight TTL cache. This prevents repeated calls to FEMA, Overpass, and Street View for the same coordinates across multiple agent runs or multi-turn conversations.

### Implementation:

```typescript
interface CacheEntry<T> {
  data: T;
  expires: number;
}

const store = new Map<string, CacheEntry<unknown>>();

const DEFAULT_TTL_MS = 10 * 60 * 1000; // 10 minutes

export function cacheGet<T>(key: string): T | null {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expires) {
    store.delete(key);
    return null;
  }
  return entry.data as T;
}

export function cacheSet<T>(key: string, data: T, ttlMs = DEFAULT_TTL_MS): void {
  store.set(key, { data, expires: Date.now() + ttlMs });
}

export function cacheKey(prefix: string, ...args: (string | number)[]): string {
  return `${prefix}:${args.join(",")}`;
}
```

**Files touched:** `lib/cache.ts` (new)

---

## Task 2: Add caching to external API tools

Wrap each external tool with cache checks. The key is based on the tool name + coordinates (rounded to 4 decimal places to avoid near-miss cache misses).

### `lib/tools/get-climate-risk.ts`
- Before calling FEMA, check `cacheGet(cacheKey("climate", lat, lng))`
- If hit, return cached result
- If miss, fetch from FEMA, then `cacheSet`
- Keep the existing timeout and fallback logic

### `lib/tools/get-amenities.ts`
- Cache key: `cacheKey("amenities", lat, lng, types.sort().join("+"), radiusMeters)`
- Cache the full result array

### `lib/tools/analyze-streetscape.ts`
- Cache key: `cacheKey("streetview", lat, lng)`
- Cache the image URL response

### `lib/tools/get-crime-stats.ts`
- This reads a local JSON file, so caching is less critical, but you can cache the polygon lookup result to avoid re-running point-in-polygon for the same coords.

### `lib/tools/get-valuation.ts`
- Reads local JSON. Cache the result keyed by `property_id` since the computation is deterministic.

**Files touched:** All files in `lib/tools/`

---

## Task 3: Add robust error handling to every tool

Each tool should already have basic try/catch. Now make it thorough:

### Pattern for every external tool:
```typescript
try {
  // ... API call with AbortController timeout
} catch (err) {
  console.error(`[tool-name] Error:`, err instanceof Error ? err.message : err);
  return FALLBACK_RESULT;
}
```

### Specific fallbacks:

**`analyze-streetscape.ts`**: If Street View fails, return `{ image_url: "" }`. The agent should still work — it just won't have the photo. Log which coordinates failed.

**`get-climate-risk.ts`**: If FEMA is down or times out, return `{ flood_zone: "Unknown", risk_level: "minimal", description: "Flood data temporarily unavailable. Irvine generally has minimal flood risk." }`.

**`get-amenities.ts`**: If Overpass is down, return an empty array `[]`. The agent can still produce results without amenity data.

**`get-crime-stats.ts`**: If point-in-polygon finds no matching zone, return a city-wide average: `{ neighborhood: "Irvine (city average)", violent_crime_rate: 31, property_crime_rate: 1400, total_incidents: 0, vs_city_avg: "average", vs_national_avg: "well_below", safety_grade: "B" }`.

**`get-valuation.ts`**: If the property ID is not found, return a fallback with zero values and `assessment: "Property not found in database."`.

**`search-properties.ts`**: If no properties match the filters, return all properties (let the agent see the full dataset and pick what's closest).

**Files touched:** All files in `lib/tools/`

---

## Task 4: Refine the system prompt for richer structured output

Update the system prompt in `lib/agent.ts` to ensure the agent produces well-structured output that the frontend can directly consume.

### Key additions to the system prompt:

1. **Preference chips instruction**: "Based on the user's query, identify 3-5 key preferences they expressed. For each, produce a `preference_chip` with a `label` (human-readable, e.g. 'Good Schools'), a `dimension` (matching a key of DimensionScores), and a `score` of 'high', 'medium', or 'low' indicating how well the top results satisfy that preference overall."

2. **Default amenity overlays instruction**: "Set `default_amenity_overlays` to the 1-3 amenity type strings that are most relevant to the user's query. These will be rendered on the map by default. For example, if the user mentioned schools, include 'school'."

3. **AI summary instruction**: "For each property's `ai_summary`, write exactly one sentence that a homebuyer would find useful — mention the strongest positive and the biggest tradeoff."

4. **Scoring calibration**: "When scoring dimensions, use the full 1-10 range. A score of 5 means average/neutral. Do not cluster all scores around 7-8 — differentiate clearly between properties."

### Also ensure:
- The system prompt tells Gemini to return the final `AgentResponse` as a valid JSON block fenced with ```json
- The parsing logic in `runAgent` can handle the JSON extraction from the model's text output (look for ```json ... ``` fences and `JSON.parse` the contents)

**Files touched:** `lib/agent.ts`

---

## Task 5: Improve status event granularity

Currently the agent emits one status per tool type. Refine the `onStepFinish` callback to emit more granular statuses:

- When `search_properties` is called → emit `"searching_properties"`
- When any `analyze_streetscape` is called → emit `"analyzing_streetscapes"` (only once, not per-property)
- When any `get_crime_stats` is called → emit `"checking_crime"` (once)
- When any `get_climate_risk` is called → emit `"checking_flood_zones"` (once)
- When any `get_amenities` is called → emit `"finding_amenities"` (once)
- When any `get_valuation` is called → emit `"comparing_valuations"` (once)
- After all tools finish, before final text generation → emit `"generating_response"`

Use a `Set` to track which statuses have already been emitted so duplicates are suppressed:

```typescript
const emittedStatuses = new Set<string>();

const emitOnce = (status: string) => {
  if (emittedStatuses.has(status)) return;
  emittedStatuses.add(status);
  onStatus(status);
};
```

**Files touched:** `lib/agent.ts`

---

## Task 6: Add request validation to the API route

Harden `app/api/chat/route.ts`:

- Validate that `messages` is a non-empty array
- Validate each message has `role` and `content` strings
- Return `400 Bad Request` with a JSON error body for invalid input
- Add a top-level try/catch around the entire handler for unexpected errors
- Add a `POST` method export only (reject other methods by default via Next.js App Router)

**Files touched:** `app/api/chat/route.ts`

---

## Task 7: Test the hardened backend

1. Run `pnpm dev`
2. Test with curl — normal query should still work end-to-end
3. Test error scenarios:
   - Send an empty messages array → should get 400 error
   - Temporarily set a bad FEMA URL → should get fallback climate data
   - Temporarily set a bad Street View key → should get empty image URL
   - Query for a property type that doesn't exist → should still return results
4. Verify preference chips and default_amenity_overlays are present in the response
5. Verify caching works: run the same query twice, check that the second run is significantly faster (check server logs for cache hits)

---

## Completion checklist

- [ ] `lib/cache.ts` — in-memory TTL cache with get/set/key helpers
- [ ] All 6 tools use caching for external API calls
- [ ] All 6 tools have robust error handling with meaningful fallbacks
- [ ] System prompt refined for preference chips, default overlays, AI summaries, score calibration
- [ ] Status events emit once per tool type, with `"generating_response"` at the end
- [ ] API route validates request body, returns 400 for bad input
- [ ] AgentResponse includes well-formed `preference_chips` and `default_amenity_overlays`
- [ ] Backend works under error conditions (FEMA down, Overpass down, bad Street View key)
- [ ] `pnpm build` succeeds
- [ ] Commit with: `feat(agent): add caching, error handling, and refined structured output`

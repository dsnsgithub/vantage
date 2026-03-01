# Vantage: Product Requirements Document (v3)

## Agentic AI Real Estate Assistant

**Product:** Vantage
**Track:** Best Use of AI in Real Estate -- First American
**Team Size:** 3
**Timeline:** 30 hours
**Stack:** Next.js, Gemini 2.5 Flash / Pro (cascade), Mapbox GL JS

---

## Vision

A conversational AI homebuyer assistant that takes a natural-language description of your ideal living situation and returns a scored, mapped, and visually explained set of property recommendations -- powered by an agentic AI that autonomously gathers real-world data from multiple sources.

---

## Why This Architecture

v1 was a thin LLM wrapper. v2 introduced agentic tool-calling. **v3** upgrades to a **Gemini model cascade** (2.5 Flash primary, 2.5 Pro fallback) with 1M token context, native vision, and optimized agentic tool-calling. It adds a **crime statistics tool** for composite safety scoring, makes amenity queries **dynamically reasoned** by the AI based on user context, and prioritizes a **beautiful, ambient UI** where key insights are visible at a glance -- no clicking required. **v3.1** adds a **cinematic drone-pan landing**, **3D terrain with dawn lighting**, an **immersive loading experience**, and a **Zillow-style listing popover**.

The AI layer is an **agentic system** that autonomously decides what data to gather, performs **real computer vision** on Street View imagery, pulls **real crime data**, **real climate risk data**, queries **real geographic amenity data** (with AI-selected categories), and reasons about **property valuation** -- all orchestrated by a Gemini model cascade with tool-calling. A rate-limit-aware cascade (Flash -> Pro -> local fallback) ensures the demo never fails. The only mock data is the property listings and comparable sales.

---

## User Flow

```mermaid
flowchart TD
    A["Chat Landing Page"] -->|"User: 'quiet family home in Irvine, good schools, under 800k, low crime'"| B["Gemini Agent Cascade"]
    B -->|"Tool: search_properties"| C["Mock Property DB"]
    C -->|"Returns 12 candidates"| B
    B -->|"Tool: analyze_streetscape x5"| D["Street View + Gemini Vision"]
    D -->|"Greenness: 8, Walkability: 6, Aesthetic: 7"| B
    B -->|"Tool: get_crime_stats x5"| CrimeDB["Irvine Crime Dataset"]
    CrimeDB -->|"Violent: 12/100k, Property: 89/100k"| B
    B -->|"Tool: get_climate_risk x5"| E["FEMA Flood API"]
    E -->|"Zone X, minimal risk"| B
    B -->|"Reasons: user wants schools + quiet"| F_reason["Dynamic Amenity Selection"]
    F_reason -->|"Tool: get_amenities types=school,library,park,playground"| F["Overpass API"]
    F -->|"3 schools, 2 parks, 1 library"| B
    B -->|"Tool: get_valuation x5"| G["Mock Comps"]
    G -->|"Priced 5% below area median"| B
    B -->|"Final ranked results"| H["Map View with At-a-Glance Overlays"]
    H -->|"Click for detail"| I["Detail Panel + Radar Drill-Down"]
    I -->|"'show me quieter options'"| B
```

### Step 1: Chat Landing Page (Cinematic Drone-Pan)

- Full-screen landing with a **live Mapbox map** as the background, slowly panning forward like a cinematic aerial drone shot over Irvine. The map uses Mapbox Standard style with **dawn lighting** for warm golden tones on 3D buildings, steep pitch (~72 degrees), and `requestAnimationFrame`-driven bearing rotation. Labels, POIs, and pedestrian roads are stripped via Standard style config slots. A multi-stop gradient overlay sits on top so the Vantage branding and chat input float cleanly above the moving city.
- Prompt suggestions as clickable chips with subtle warm hover emphasis: "Quiet family home near good schools in Irvine under $800k", "Walkable studio near transit, I bike everywhere", "Low-risk investment property with strong rental potential"
- Smooth animated transition to split view (chat left, map right) on first submission. **The same map instance** transitions from cinematic drone mode to results mode -- the camera flies from the aerial perspective down to the results bounds. No jarring map swap.
- The transition itself should feel polished -- the chat input slides to the sidebar while the map settles into its results view

### Step 2: Agentic AI Processing (~8-15 seconds, immersive loading)

The Gemini agent (2.5 Flash primary, 2.5 Pro fallback) receives the user query and autonomously decides which tools to call and in what order. During processing, the **map area continues its aerial pan** from the landing -- the user sees the city drift beneath them while rich status descriptions overlay the scene:

1. `search_properties(location, budget, bedrooms, ...)` -- filters mock dataset, returns candidates
2. `analyze_streetscape(lat, lng)` -- fetches Street View image, sends to Gemini vision for greenness/walkability/aesthetic/safety scoring
3. `get_crime_stats(lat, lng)` -- queries pre-curated Irvine crime dataset for neighborhood crime rate, violent/property breakdown, comparison to city and national averages
4. `get_climate_risk(lat, lng)` -- queries FEMA NFHL API for flood zone + risk level
5. `get_amenities(lat, lng, types[])` -- the LLM reasons about which amenity types matter based on the user's prompt (e.g., user mentions "kids" -> school, playground, pediatrician, daycare; user mentions "cycling" -> bike lanes, bike shops, trails; user mentions "foodie" -> restaurants, farmers markets, grocery)
6. `get_valuation(property)` -- compares against mock comparable sales, returns price assessment

Status stream during processing with descriptive labels: "Searching properties..." -> "Analyzing streetscapes with computer vision..." -> "Checking neighborhood crime data..." -> "Checking FEMA flood zones..." -> "Finding nearby schools and parks..." -> "Comparing valuations..." A subtle vignette/blur pulse on the map lifts when results arrive and the camera flies down to the results bounds.

**Why this matters for judges:** The AI autonomously gathers real-world data from 5+ sources, performs genuine computer vision, and reasons about which amenities to even look for based on the user's lifestyle description. The immersive loading experience keeps the user engaged while demonstrating the AI's depth. This is not a prompt wrapper.

### Step 3: Map Results View (At-a-Glance Design)

The initial map view should communicate key information **without requiring any clicks**:

- **Mapbox Standard style** with **3D terrain** (raster DEM exaggeration), **dawn lighting** (`lightPreset: 'dawn'` mandatory on all map instances for warm golden tones matching the cream palette), tilted perspective (`pitch: 60`, `bearing: -30`), and 3D buildings enabled. The map feels like a modern field guide with depth, not a flat dashboard.
- Property markers with **soft halo emphasis**: sage = great match, ochre = decent, terracotta = poor. Halo intensity correlates with score strength. The #1 pick pulses gently.
- **User priority indicators on the map by default**: If the user asked about schools, the top 2-3 nearest schools per top property are shown as small labeled pins with faint connecting path lines. If they asked about transit, bus/train stops appear. The agent's structured response includes which amenity types to display by default based on user priorities.
- Left sidebar: scrollable result cards with address, price, mini score bar (colored segments per dimension), 1-sentence AI summary
- **Preference chips** at the top of the sidebar: the user's extracted priorities (e.g., "Low Crime", "Good Schools", "Under $800k") shown as softly lit tag chips. Highly-scored preferences lean sage; tradeoffs lean ochre/terracotta. Hovering a chip highlights which properties score best on that dimension.
- Chat input persists at the bottom of the sidebar for follow-up queries

### Step 4: Property Detail Panel (Drill-Down)

Click a marker or sidebar card to slide open the detail panel. This is the deep-dive view:

- **Radar/spider chart**: Transit, Walkability, Schools, Safety (composite of vision safety_feel + crime stats), Noise, Greenness, Financial Health, Climate Risk
- **Composite Safety Score**: Merges the vision-based "does this street feel safe?" with the data-driven crime rate. e.g., "Safety: 7/10 -- The street appears well-lit and residential (vision: 8/10), but the broader neighborhood has a slightly elevated property crime rate (crime data: 6/10)."
- **LLM reasoning paragraph**: Full natural-language explanation of tradeoffs
- **Street View photo**: The actual image the AI analyzed, displayed in the panel
- **Full amenity overlays** (toggled by clicking radar chart dimensions):
  - Schools: school markers with walking paths + distance labels
  - Transit: bus/train markers + walking routes
  - Dynamic: whatever the AI queried (playgrounds, bike shops, etc.)
  - Climate: flood zone polygon overlay shaded by risk level
  - Crime: neighborhood boundary with color-coded crime density
- **"View Full Listing" popover**: A Zillow-style listing sheet triggered from the detail panel. Shows price, Street View photo, beds/baths/sqft, year built, property type, HOA, full description. Uses data already in `ScoredProperty.property` -- no additional API calls.

### Step 5: Multi-Turn Refinement

User can type follow-ups in the persistent chat sidebar:

- "Show me quieter options" -- agent re-scores with elevated noise weight
- "What about something closer to UCI?" -- agent re-filters by proximity
- "Compare #1 and #3 side by side" -- agent generates comparison
- "Why is #2 rated low for safety?" -- agent explains with both Street View observations AND crime data
- "I also care about restaurants nearby" -- agent calls get_amenities with restaurant type for existing results

Chat history maintained. Gemini's 1M token context window easily holds the full conversation + all prior tool results.

---

## Technical Architecture

```mermaid
flowchart TB
    subgraph client ["Frontend: Next.js + Mapbox"]
        ChatUI["Chat UI with message history"]
        MapLayer["Mapbox GL JS: markers, glow effects, paths, overlays"]
        DetailPanel["Detail Panel: radar chart, reasoning, overlays"]
    end

    subgraph api ["Next.js API Routes"]
        ChatRoute["/api/chat -- streaming"]
    end

    subgraph agent ["Agentic LLM: Gemini Cascade"]
        LLM["Gemini 2.5 Flash / Pro cascade"]
        T1["search_properties"]
        T2["analyze_streetscape"]
        T2b["get_crime_stats"]
        T3["get_climate_risk"]
        T4["get_amenities -- dynamic types"]
        T5["get_valuation"]
    end

    subgraph data ["Data Sources"]
        MockDB["Mock Property JSON"]
        StreetView["Google Street View Static API"]
        CrimeData["Irvine Crime Stats Dataset"]
        FEMA["FEMA NFHL REST API"]
        OSM["Overpass API / OpenStreetMap"]
        MockComps["Mock Comparable Sales JSON"]
    end

    ChatUI -->|"POST messages[]"| ChatRoute
    ChatRoute -->|"System prompt + 6 tools + messages"| LLM
    LLM --> T1 --> MockDB
    LLM --> T2 --> StreetView
    T2 -->|"Image -> Gemini Vision"| LLM
    LLM --> T2b --> CrimeData
    LLM --> T3 --> FEMA
    LLM --> T4 --> OSM
    LLM --> T5 --> MockComps
    LLM -->|"Streamed structured response"| ChatRoute
    ChatRoute -->|"SSE stream"| ChatUI
    ChatUI --> MapLayer
    ChatUI --> DetailPanel
    DetailPanel -->|"Walking paths"| MapLayer
```

### Stack

- **Frontend**: Next.js 16 (App Router), Tailwind CSS v4, Mapbox GL JS (Standard style, 3D terrain, dawn lighting), Recharts (radar chart), Framer Motion (transitions)
- **Backend**: Next.js API routes (TypeScript). No separate server.
- **LLM**: **Gemini 2.5 Flash** (primary) / **Gemini 2.5 Pro** (quality fallback) via Vercel AI SDK (`@ai-sdk/google`). Model cascade with automatic 429/timeout failover. Local deterministic fallback as last resort. 1M token context, native vision, optimized tool-calling, `thinkingConfig` for cost/speed balance.
- **Vision**: Gemini's native multimodal capability -- send Street View image URL in the tool result, Gemini analyzes it inline.
- **External APIs** (all free, no auth or free tier):
  - Google Street View Static API: `https://maps.googleapis.com/maps/api/streetview?size=640x480&location=LAT,LNG&key=KEY` (free tier: 28k/month)
  - FEMA NFHL: `https://hazards.fema.gov/gis/nfhl/rest/services/public/NFHL/MapServer/28/query?geometry=LNG,LAT&...&f=json` (free, no auth)
  - Overpass API: `https://overpass-api.de/api/interpreter?data=[out:json];node(around:RADIUS,LAT,LNG)[amenity=school];out;` (free, no auth)
  - Mapbox Directions API: walking routes (free tier: 100k/month)
- **Local datasets** (pre-curated, no API risk):
  - Irvine crime statistics by neighborhood zone (sourced from FBI CDE + Irvine PD public reports)

### Data

- **Mock properties**: ~30-50 JSON entries for Irvine, CA. Fields: `id, address, lat, lng, price, beds, baths, sqft, year_built, property_type, hoa_monthly, description`. No pre-computed scores -- the agent computes scores live using real data from its tools.
- **Mock comparable sales**: ~100 recent "sales" in the area with `address, lat, lng, sold_price, sold_date, sqft, beds, baths`. Used by the valuation tool.
- **Irvine crime dataset**: ~15-20 neighborhood zones with `zone_name, zone_polygon (lat/lng bounds), violent_crime_rate_per_100k, property_crime_rate_per_100k, total_incidents_2024, comparison_to_city_avg, comparison_to_national_avg`. Sourced from public FBI CDE data and Irvine PD crime analysis reports. Irvine averages 31.3 violent crimes / 100k (70% below national avg) so there IS variation between neighborhoods to make this interesting.
- Everything else is **real data** fetched live.

---

## LLM Tool Definitions (6 tools)

### 1. `search_properties`

- **Input**: `{ location: string, max_price?: number, min_beds?: number, property_type?: string }`
- **Logic**: Filters mock JSON dataset
- **Returns**: Array of matching properties

### 2. `analyze_streetscape`

- **Input**: `{ lat: number, lng: number }`
- **Logic**: Fetches Google Street View image URL -> sends to Gemini vision with prompt: "Analyze this street view image. Score 1-10 for: tree canopy coverage, sidewalk quality and walkability, building condition and aesthetic appeal, overall sense of safety and enclosure. Provide brief reasoning for each."
- **Returns**: `{ greenness: number, walkability: number, aesthetic: number, safety_feel: number, reasoning: string, image_url: string }`
- Note: `image_url` is returned so the frontend can display the actual photo the AI analyzed

### 3. `get_crime_stats`

- **Input**: `{ lat: number, lng: number }`
- **Logic**: Finds which Irvine neighborhood zone contains the coordinates (point-in-polygon), returns crime stats for that zone
- **Returns**: `{ neighborhood: string, violent_crime_rate: number, property_crime_rate: number, total_incidents: number, vs_city_avg: string, vs_national_avg: string, safety_grade: "A"|"B"|"C"|"D"|"F" }`
- Combined with `analyze_streetscape.safety_feel` to produce a **composite safety score** in the final reasoning

### 4. `get_climate_risk`

- **Input**: `{ lat: number, lng: number }`
- **Logic**: Queries FEMA NFHL REST API for flood zone at coordinates
- **Returns**: `{ flood_zone: string, risk_level: "minimal"|"moderate"|"high", description: string }`

### 5. `get_amenities` (Dynamic)

- **Input**: `{ lat: number, lng: number, types: string[], radius_meters: number }`
- **`types` is a free-form string array.** The LLM decides which amenity categories to query based on the user's expressed interests. Examples of valid types:
  - User says "good schools": `["school", "library"]`
  - User says "I bike everywhere": `["bicycle_rental", "bicycle_shop", "cycleway"]`
  - User says "young kids": `["school", "kindergarten", "playground", "childcare"]`
  - User says "foodie": `["restaurant", "cafe", "marketplace", "fast_food"]`
  - User says "I run a lot": `["park", "sports_centre", "fitness_centre"]`
  - Default (no specific preference): `["school", "bus_stop", "supermarket", "park"]`
- **Logic**: Maps each type to an Overpass API `amenity=` or `leisure=` or `shop=` tag and queries within radius
- **Returns**: `{ type: string, name: string, lat: number, lng: number, distance_meters: number }[]`
- The system prompt instructs Gemini to reason about which types are relevant before calling this tool

### 6. `get_valuation`

- **Input**: `{ property_id: string }`
- **Logic**: Finds property in mock DB, pulls mock comparable sales within 1 mile, computes price-per-sqft stats
- **Returns**: `{ asking_price_per_sqft: number, area_median_per_sqft: number, percentile: number, comparable_sales: [...], assessment: string }`

---

## UI/UX Design Philosophy

The design should feel like a premium product, not a hackathon prototype.

### Visual Language

- **Cream parchment base theme** with ink-toned text. Think: refined field guide + traditional map table, not a high-contrast dashboard.
- **Warm translucent panels** for sidebar and detail panels (soft blur, subtle border, paper-like surface).
- **Soft halo emphasis** as the primary visual signal for scoring. No neon colors -- use muted sage, ochre, and terracotta accents that feel calm and legible.
- **Minimal chrome**. Prefer soft borders and layered paper shadows over hard UI framing.

### At-a-Glance Map View (No Click Required)

When results first load, the user should understand the top recommendations and their key tradeoffs WITHOUT clicking anything:

- Property markers emit **soft score halos** (sage = great, ochre = decent, terracotta = poor). The halo is CSS/Mapbox-powered, not just a colored dot.
- The #1 pick marker has a gentle **pulse animation**.
- **Top priority amenities are drawn on the map by default.** If the user asked about schools, the nearest schools to the top 3 properties appear as small labeled pins with faint path lines connecting them to the properties. This is NOT a click-to-reveal feature -- it's the first thing the user sees.
- **Preference chips** in the sidebar header: the user's extracted priorities ("Low Crime", "Good Schools", "Under $800k") rendered as softly highlighted tags. Sage = this preference is well-satisfied across results. Ochre/terracotta = tradeoff exists. Hovering a chip highlights which properties score best/worst on that dimension.

### Transitions

- **Drone landing -> split map view**: The same map instance transitions from cinematic aerial pan to results view. The sidebar slides in from the left, the map camera flies from steep pitch down to the results bounds. No map swap.
- Property card hover: subtle lift + glow intensification
- Detail panel open: slide-in from right with backdrop blur
- Amenity overlay toggle: markers fade in with staggered animation
- Loading states: immersive aerial pan with rich status bar (not spinners), skeleton shimmer for sidebar cards

### Streaming Status

During agentic processing, show a sleek status bar or animated text sequence:
"Searching properties..." -> "Analyzing streetscapes..." -> "Checking crime data..." -> "Checking flood zones..." -> "Finding nearby amenities..." -> "Comparing valuations..."
Each step appears as the agent actually reaches it (streamed from the tool-calling loop). This builds anticipation and demonstrates the AI's depth.

---

## Track Alignment: "Best Use of AI in Real Estate"

The track calls out specific categories. Here's how Vantage v3 hits each one:

| Track Criteria | How Vantage Addresses It |
|---|---|
| **Smarter search and personalization** | Natural language search with agentic property matching. The user describes their life, and the AI figures out what matters. The AI even decides which amenity types to search for based on the user's lifestyle. |
| **Clearer valuation and climate risk insights** | Real FEMA flood data + valuation analysis with comparable sales reasoning. The AI explains WHY a property is priced the way it is and whether climate risk should concern the buyer. |
| **AI's transformative potential** | Computer vision on actual Street View imagery. The AI literally "looks" at the street and tells you what it sees. Combined with real crime data for composite safety scoring. |
| **Practical technical execution** | 6-tool agentic architecture on Gemini cascade (Flash/Pro/local fallback), real external data sources (FEMA, OSM, Street View, crime stats), streaming responses with live status, 3D terrain with dawn lighting. |
| **Thoughtful UX** | Cinematic drone-pan landing, immersive loading with aerial view, at-a-glance soft-halo scoring on 3D terrain, priority amenities visible immediately, Zillow-style listing popover, multi-turn refinement. No black-box -- every score is visually provable. |

---

## Work Split (3 People, ~30 Hours)

See `AGENTS.md` for detailed file ownership and phase-by-phase task assignments.

### Person A (Backend + AI Agent)

- `/api/chat` route using Vercel AI SDK (`@ai-sdk/google`) with 6 tool definitions
- Tool implementations: search_properties, analyze_streetscape, get_crime_stats, get_climate_risk, get_amenities (dynamic), get_valuation
- Google Street View API integration
- Gemini vision integration for streetscape analysis
- FEMA NFHL API integration
- Overpass API integration with dynamic type mapping
- System prompt engineering: tool descriptions, output format, amenity reasoning instructions
- Streaming status events for frontend status bar
- Multi-turn conversation handling
- Error handling, fallbacks, caching
- **Model cascade** (`lib/model.ts`): Flash -> Pro -> local fallback with 429/timeout retry logic

### Person B (Map + Visualization)

- **Mapbox Standard style** with 3D terrain, **dawn lighting**, tilted perspective
- **Cinematic drone-pan camera** controller for landing and loading states
- Property markers with soft score halos, pulse animation on #1
- At-a-glance amenity overlay (default-visible paths/pins for user priorities)
- Detail panel: radar chart (Recharts), reasoning display, Street View photo
- **Zillow-style listing popover** with full property details
- Drill-down overlays: amenity markers + Mapbox Directions walking paths
- Climate risk overlay: flood zone polygon on map
- Crime overlay: neighborhood color coding

### Person C (Chat UI + UX + Transitions)

- **Cinematic drone-pan landing page** with gradient overlay and staggered content reveal
- Smooth chat -> split-view transition (Framer Motion), seamless map camera fly
- **Immersive loading state** with aerial pan and rich status descriptions
- Chat sidebar with message list, input, streaming status bar
- Sidebar result cards with mini score bars, AI summary
- Preference chips in sidebar header with hover highlighting
- Warm translucent panel styling, loading skeletons
- Responsive layout, all transitions and polish

---

## Timeline (30 Hours, 3-Person Phased)

Each phase ends with a merge checkpoint where all 3 branches merge to main and the team debugs together before proceeding.

| Phase | Hours | Deliverables |
|---|---|---|
| **Phase 1: Foundation** | 0-4 | Deps installed, shared types defined, mock datasets created, cream map-inspired theme CSS, folder scaffold, empty component shells. Everyone can work independently after this. |
| **Phase 2: Core Pipeline** | 4-10 | End-to-end flow: chat input -> Gemini agent -> tool execution -> streamed results -> map pins. Hardest integration point. |
| **Phase 3: Rich Visualization** | 10-16 | Detail panel with radar chart, glow markers, chat-to-split-view transition, preference chips, result cards. Premium look and feel. |
| **Phase 4: Overlays & Polish** | 16-22 | Flood/crime/amenity overlays, multi-turn conversation, loading skeletons, responsive layout, transition polish. Feature-complete. |
| **Phase 5: Cinematic Polish + Model Resilience** | 22-28 | Model cascade (Flash/Pro/local), cinematic drone-pan landing with dawn lighting, 3D terrain + Standard style, immersive loading state, Zillow-style listing popover. Demo-wow features. |
| **Phase 6: Demo Prep** | 28-30 | All 3 together: integration testing, edge cases, performance tuning, final visual polish, demo rehearsal. |

---

## Risk Mitigation

| Risk | Mitigation |
|---|---|
| **Google Street View API key** | Need this on day 1. If blocked, fall back to Mapillary or skip vision and use LLM training knowledge. |
| **LLM rate limits** | **Model cascade**: Gemini 2.5 Flash (10 RPM, 500 RPD) as primary, Gemini 2.5 Pro (5 RPM, 100 RPD) as fallback, local deterministic agent as last resort. On 429/timeout, automatically try the next model. Set `VANTAGE_MODEL_PREFERENCE=auto` for cascade or force a specific model for debugging. |
| **FEMA API downtime** | Cache known flood zone responses for Irvine as fallback JSON. |
| **Overpass API rate limits** | Batch queries, cache results per lat/lng. Add 2-second timeout with graceful fallback. |
| **Crime data accuracy** | Pre-curated dataset from public sources. Ensure enough neighborhood-level variation (e.g., areas near freeways vs. residential cores). |
| **LLM latency with 6 tool calls** | Agent loop can take 10-20 seconds. Stream status updates over the immersive aerial loading view -- this makes the demo MORE impressive as the user sees the AI working step by step above a cinematic 3D cityscape. |
| **Budget** | Gemini 2.5 Flash free tier is generous (500 RPD). With caching and `thinkingConfig`, ~50 demo runs should cost nothing on the free tier. |

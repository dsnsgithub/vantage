# Vantage

**Tell it how you want to live. It finds where.**

Vantage is a conversational AI homebuyer assistant that turns a natural-language description of your ideal lifestyle into scored, mapped, and visually explained property recommendations — powered by an agentic AI that autonomously gathers real-world data from 5+ live sources, performs computer vision on actual street imagery, and reasons about what matters to *you*.

> *"Quiet family home near good schools in Irvine under $800k"*
>
> Vantage searches properties, analyzes Street View photos with AI vision, pulls real crime statistics, queries FEMA flood zones, finds nearby schools and parks, compares valuations — then ranks everything on a beautiful map with at-a-glance scoring. No forms. No filters. Just a conversation.

---

## What Makes This Different

Most real estate tools are filter-based: pick beds, pick price, scroll through listings. Vantage flips the model:

| Traditional Search | Vantage |
|---|---|
| Rigid filters (beds, baths, price) | Natural language: *"I bike everywhere and want a quiet street with trees"* |
| Listings show price and photos | AI scores 8 dimensions: safety, walkability, greenness, schools, transit, noise, climate risk, financial health |
| Safety = "check the crime map yourself" | Composite safety from **real crime data** + **AI vision analysis** of the actual street |
| Climate risk = unknown | Live **FEMA flood zone** query for every property |
| Nearby amenities = generic list | AI **reasons about your lifestyle** to decide which amenities to even search for |
| Static listings page | Interactive Mapbox map with score-based glow halos, amenity overlays, and walking paths |

---

## The AI Architecture

Vantage is not a prompt wrapper. It's a **6-tool agentic system** built on Gemini 2.5 Pro that autonomously decides what data to gather based on your query.

```
User: "quiet family home near good schools, low crime, under $800k"
                              │
                    ┌─────────▼──────────┐
                    │  Gemini 2.5 Pro    │
                    │  Agentic Backbone   │
                    └─────────┬──────────┘
                              │ autonomously calls 6 tools
          ┌───────────────────┼───────────────────┐
          │                   │                   │
    ┌─────▼─────┐     ┌──────▼──────┐    ┌───────▼───────┐
    │  search    │     │  streetscape │    │  crime stats  │
    │  properties│     │  vision      │    │  (real data)  │
    └─────┬─────┘     └──────┬──────┘    └───────┬───────┘
          │                   │                   │
    ┌─────▼─────┐     ┌──────▼──────┐    ┌───────▼───────┐
    │  FEMA     │     │  amenities   │    │  valuation    │
    │  flood    │     │  (dynamic)   │    │  comps        │
    └─────┬─────┘     └──────┬──────┘    └───────┬───────┘
          │                   │                   │
          └───────────────────┼───────────────────┘
                              │
                    ┌─────────▼──────────┐
                    │  Scored & Ranked   │
                    │  Results on Map    │
                    └────────────────────┘
```

### The 6 Tools

| # | Tool | Data Source | What It Does |
|---|------|-----------|-------------|
| 1 | `search_properties` | Local dataset | Filters properties by location, price, beds, type |
| 2 | `analyze_streetscape` | Google Street View + Gemini Vision | Fetches the actual street photo, then the AI *looks at it* and scores greenness, walkability, aesthetics, and safety feel (1-10) |
| 3 | `get_crime_stats` | Curated Irvine crime dataset (FBI CDE + Irvine PD) | Point-in-polygon lookup for neighborhood crime rates, violent/property breakdown, city and national comparisons, safety grade A-F |
| 4 | `get_climate_risk` | FEMA NFHL REST API (live) | Real flood zone classification and risk level for exact coordinates |
| 5 | `get_amenities` | Overpass API / OpenStreetMap (live) | AI *reasons about which amenity types matter* based on your lifestyle, then queries them dynamically |
| 6 | `get_valuation` | Comparable sales dataset | Price-per-sqft analysis, area median comparison, percentile ranking |

### Why the Amenity Tool Is Special

The AI doesn't just search for generic amenities. It **reads your query and reasons** about what categories to look for:

- *"I have young kids"* → `school`, `kindergarten`, `playground`, `childcare`
- *"I bike everywhere"* → `bicycle_rental`, `bicycle_shop`, `cycleway`
- *"I'm a foodie"* → `restaurant`, `cafe`, `marketplace`
- *"I run a lot"* → `park`, `sports_centre`, `fitness_centre`

This is agentic reasoning, not keyword matching.

### Composite Safety Scoring

Safety isn't one number — it's a fusion of two independent signals:

1. **AI Vision** (streetscape tool): Gemini looks at the actual Street View photo and scores how safe the street *feels* — lighting, enclosure, condition, visibility
2. **Crime Data** (crime stats tool): Real violent and property crime rates for that neighborhood, compared to city and national averages

The agent combines both into a composite safety score and explains the reasoning: *"The street appears well-lit and residential (vision: 8/10), but the broader neighborhood has a slightly elevated property crime rate (crime data: 6/10)."*

---

## User Experience

### 1. Conversational Landing

A clean, warm parchment-themed landing page with a single chat input. No dropdowns, no filters, no cognitive load. Just: *"Describe your ideal home and neighborhood."*

Prompt chips offer inspiration for first-time users.

### 2. Live Agent Status

As the AI works, a streaming status bar shows each step in real time:

**Searching properties** → **Analyzing streetscapes** → **Checking crime data** → **Checking flood zones** → **Finding nearby amenities** → **Comparing valuations**

This builds trust and demonstrates depth — the user sees the AI gathering evidence from multiple sources.

### 3. Map Results (At-a-Glance)

Results appear on a Mapbox map with **no clicks required** to understand the top picks:

- **Score halos**: Sage glow = great match, ochre = decent, terracotta = poor. Intensity = confidence.
- **Pulse animation** on the #1 pick
- **Priority amenities drawn by default**: If you asked about schools, the nearest schools appear as labeled pins with connecting path lines — immediately visible
- **Preference chips** in the sidebar show your extracted priorities with color-coded satisfaction levels

### 4. Detail Deep-Dive

Click any property to reveal:

- **Radar chart** across 8 dimensions (transit, walkability, schools, safety, noise, greenness, financial health, climate risk)
- **Street View photo** — the actual image the AI analyzed
- **AI reasoning** — full natural-language explanation of tradeoffs
- **Amenity overlays** — toggle schools, transit, parks, flood zones, crime density on the map

### 5. Multi-Turn Refinement

The conversation continues:

- *"Show me quieter options"*
- *"What about something closer to UCI?"*
- *"Why is #2 rated low for safety?"*
- *"I also care about restaurants nearby"*

Gemini's 1M token context window holds the full conversation and all prior tool results.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript (strict mode) |
| LLM | Gemini 2.5 Pro via Vercel AI SDK |
| Vision | Gemini 2.5 Pro multimodal (analyzes Street View images inline) |
| Map | Mapbox GL JS |
| Charts | Recharts (radar/spider) |
| Animation | Framer Motion |
| Styling | Tailwind CSS v4 |
| External APIs | Google Street View, FEMA NFHL, Overpass/OSM |
| Streaming | Server-Sent Events (SSE) |

---

## Running Locally

```bash
# Install dependencies
pnpm install

# Set up environment variables
cp .env.local.example .env.local
# Add your keys to .env.local:
#   GOOGLE_GENERATIVE_AI_API_KEY=<Gemini API key>
#   GOOGLE_STREET_VIEW_API_KEY=<Street View key>
#   NEXT_PUBLIC_MAPBOX_TOKEN=<Mapbox public token>

# Start the dev server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) and describe your ideal home.

---

## Track Alignment: Best Use of AI in Real Estate

| Criteria | How Vantage Delivers |
|----------|---------------------|
| **Smarter search & personalization** | Natural language in, agentic property matching out. The AI decides which amenity types to search based on your lifestyle — not a fixed filter set. |
| **Clearer valuation & climate risk** | Live FEMA flood data + comparable sales analysis with AI-generated explanations of pricing and risk. |
| **AI's transformative potential** | Real computer vision on Street View imagery. The AI literally *sees* the street. Combined with crime data for composite safety scoring that doesn't exist in any consumer product today. |
| **Technical execution** | 6-tool agentic architecture, 5+ real data sources, streaming status, structured tool-calling with Gemini 2.5 Pro. |
| **Thoughtful UX** | At-a-glance scoring with no clicks required. Score halos, priority amenities on the map, preference chips. Every AI score is visually provable — not a black box. |

---

## Team

Built in 30 hours at IrvineHacks 2026.

# Follow-Up Feature Implementations

Additions and deviations from the initial PRD that were introduced during development.

---

## 1. Cinematic Drone-Pan Landing Background

**Component:** `app/components/ui/CityScene.tsx`

Replaced the PRD's static "dark, sleek background" on the landing page with a live, non-interactive Mapbox map that continuously pans forward like a slow aerial drone shot. The camera starts at Irvine coordinates (`-117.831, 33.680`) with a steep `pitch: 78` and `bearing: 30`, and the view creeps forward using `requestAnimationFrame` at a `panSpeed` of `0.0000001` degrees per millisecond. Labels, POIs, transit markers, and pedestrian roads are all stripped via `setConfigProperty` on the Mapbox Standard basemap. A multi-stop gradient overlay sits on top (`bg-gradient-to-t from-[var(--bg-primary)] via-[var(--bg-primary)]/60 to-[var(--bg-primary)]/10`) so the Vantage branding and chat input float cleanly above the moving city. The Mapbox logo and attribution are hidden with injected CSS (`display: none !important`). The `lightPreset` defaults to `"dawn"` for a warm golden tone on the buildings.

---

## 2. Warm Cream Color Palette (Light Theme)

**File:** `app/globals.css`

The PRD specified a dark base theme with light text. The implementation pivoted to a warm, cream-toned light palette to create a more inviting, premium real-estate feel. Defined as CSS custom properties:

- `--bg-primary: #F7F3EE` (warm off-white)
- `--bg-secondary: #EDE7DD` (slightly darker cream)
- `--bg-glass: rgba(255, 250, 243, 0.65)` (translucent warm white)
- `--text-primary: #2C2416` (deep brown-black)
- `--text-secondary: #7A6E5D` (warm gray)
- `--text-muted: #B5A898` (faded tan)
- `--accent: rgba(156, 114, 72, 0.85)` (copper-bronze)

Chat bubbles use warm-toned backgrounds (`--bg-bubble-user: #E5DDD0`, `--bg-bubble-assistant: #EDE7DD`) instead of dark panels.

---

## 3. Liquid Glass Effect

**File:** `app/globals.css`

Extended the PRD's glassmorphism pattern (`bg-white/5 backdrop-blur-xl border border-white/10`) into a richer "liquid glass" treatment used on the landing chat input, prompt chips, and loading steps. Implemented as the `.liquid-glass` class:

```css
background: linear-gradient(135deg,
  rgba(255, 252, 247, 0.82) 0%,
  rgba(245, 238, 228, 0.72) 50%,
  rgba(255, 252, 247, 0.78) 100%);
backdrop-filter: blur(48px) saturate(1.6);
border: 1px solid rgba(255, 255, 255, 0.55);
border-radius: 1.25rem;
box-shadow:
  0 0 0 0.5px rgba(255, 255, 255, 0.3),
  0 8px 32px rgba(120, 100, 70, 0.1),
  0 2px 8px rgba(120, 100, 70, 0.06),
  inset 0 1px 0 rgba(255, 255, 255, 0.5);
```

The 48px blur with 1.6x saturation creates a frosted-glass look that pairs with the warm palette, and the inset top highlight simulates a light refraction edge.

---

## 4. Drone Loading State

**File:** `app/page.tsx`

Instead of only showing a status bar during agentic processing (as the PRD described), the loading state fills the entire map area with a second `CityScene` instance configured for Irvine's center (`-117.790, 33.700`) at `pitch: 72`, `bearing: -20`, `zoom: 15.5`, `lightPreset: "dusk"`, and a slightly faster `panSpeed: 0.00000015`. A semi-transparent gradient (`from-[var(--bg-primary)]/40 to-transparent`) softens the aerial view, and the `LoadingSteps` component is centered over it. This gives the user something visually engaging while the agent works through its 6-tool pipeline.

---

## 5. Vertical Step-Based Loading Indicator

**Component:** `LoadingSteps` in `app/page.tsx`

The PRD described a simple horizontal status bar showing streaming text like "Searching properties..." sequentially. The implementation replaces this with a vertical timeline of all 7 agentic steps rendered inside a `liquid-glass` container. Each step shows one of three states:

- **Completed:** A green checkmark that springs in (`scale: 0 → 1`, spring with `stiffness: 400, damping: 15`) inside a `bg-green-600/15` circle, connected by a green vertical line (`rgba(22, 101, 52, 0.25)`)
- **Current:** An accent-colored spinner ring (`border-2 border-[var(--accent)] border-t-transparent animate-spin`) with the label in `font-medium`
- **Pending:** A small muted dot (`bg-[var(--border-glass)]`) with `opacity: 0.35` on the label

Steps are connected by 1px vertical lines that transition from muted to green as they complete. The active step scales up slightly (`scale: 1.1`) using a spring animation (`stiffness: 300, damping: 20`).

---

## 6. 3D Terrain with DEM Exaggeration

**Component:** `app/components/map/MapView.tsx`

The PRD specified a Mapbox dark-style map. The implementation uses `mapbox://styles/mapbox/standard` with `lightPreset: "day"` and enables 3D terrain by adding a `raster-dem` source from `mapbox://mapbox.mapbox-terrain-dem-v1` with `exaggeration: 1.2`. The map initializes at `pitch: 60` and `bearing: -20` for a tilted perspective view. 3D building objects are enabled via `show3dObjects: true`. Navigation controls are added without the compass (`showCompass: false`).

---

## 7. Gradient Logo Typography

**File:** `app/page.tsx`

The "Vantage" logo on the landing page uses a multi-stop gradient text effect instead of a solid color:

```
bg-gradient-to-r from-[#3a2e1e] via-[#9c7248] to-[#c4a06a]
bg-clip-text text-transparent drop-shadow-lg
```

This creates a dark-brown-to-gold horizontal gradient that reads as a metallic copper finish, matching the warm accent palette.

---

## 8. Staggered Content Reveal

**File:** `app/page.tsx`

The landing page content enters with three staggered Framer Motion blocks. Each uses `initial={{ opacity: 0, y: 20 }}` and `animate={{ opacity: 1, y: 0 }}` with increasing delays:

- Logo and tagline at `delay: 0.4`
- Chat input at `delay: 0.6`
- Prompt chips at `delay: 0.8`

The parent landing container exits with `exit={{ opacity: 0, scale: 0.98 }}` over 400ms, creating a subtle zoom-out-and-fade when transitioning to split view.

---

## 9. DOM-Based Map Markers with Inline Glow

**Component:** `app/components/map/MapView.tsx`

Rather than using React component-based markers (`PropertyMarker.tsx`, `GlowMarker.tsx`), the implementation creates markers directly in the DOM via `createMarkerEl`. Each marker is a 36px circle with:

- Score-based fill color (green `#4ade80`, amber `#fbbf24`, red `#f87171` using `GLOW_THRESHOLDS`)
- White `2.5px` border and layered box-shadow (`0 2px 8px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.08)`)
- CSS `transition: transform 0.2s ease` for smooth hover scale (`1.2x`) and selected scale (`1.3x`)
- The rank-1 marker gets `animation: pulse-glow 2s ease-in-out infinite`
- Event listeners for mouseenter/mouseleave are attached directly

Amenity markers are 8px indigo dots (`rgba(99, 102, 241, 0.7)`) with a `title` attribute tooltip showing name, type, and distance.

---

## 10. Custom Scrollbar Styling

**File:** `app/globals.css`

Added thin custom scrollbars for all scrollable containers:

- `width: 6px`
- Track: transparent
- Thumb: `rgba(160, 140, 110, 0.25)` with `border-radius: 3px`
- Hover state: thumb darkens to `rgba(160, 140, 110, 0.4)`

This matches the warm palette and keeps scrollbars subtle.

---

## 11. In-Memory Cache Module

**File:** `lib/cache.ts`

Added a dedicated caching layer (not described in the PRD as a standalone module). Implemented as an in-memory `Map<string, { data, expires }>` with a 30-minute default TTL. Exports three functions:

- `getCached<T>(key)` — returns cached data or `null` if expired/missing
- `setCache<T>(key, data, ttlMs?)` — stores with expiration timestamp
- `cacheKey(...parts)` — builds composite keys, rounding numbers to 4 decimal places

Used by the amenities tool to avoid regenerating data for repeated coordinate queries.

---

## 12. Seeded Mock Amenity Generator

**File:** `lib/tools/get-amenities.ts`

The PRD specified live Overpass API queries for amenity data. The implementation replaces this with a seeded pseudo-random generator using `AMENITY_TEMPLATES` — a dictionary of 12 amenity types (school, kindergarten, bus_stop, supermarket, park, restaurant, cafe, library, hospital, playground, bicycle_rental, train_station, fitness_centre) each containing 2-6 real Irvine business names. The seed is derived from the coordinates (`Math.abs(Math.round((lat * 10000 + lng * 10000) * 7919))`), ensuring the same location always generates the same amenities. Each amenity is placed at a random offset within 0.015 degrees of the property and sorted by distance.

---

## 13. OpenRouter with Gemini 2.5 Flash

**File:** `lib/agent.ts`

The PRD specified Gemini 3.1 Pro via the Vercel AI SDK (`@ai-sdk/google`). The implementation routes through OpenRouter instead (`@openrouter/ai-sdk-provider`) using the `google/gemini-2.5-flash` model. The agent loop is capped at 15 steps via `stopWhen: stepCountIs(15)`.

---

## 14. Spring-Physics Detail Panel

**Component:** `app/components/detail/DetailPanel.tsx`

The detail panel slides in from the right with spring-based Framer Motion physics (`damping: 25, stiffness: 200`) rather than a simple linear slide. The panel uses `bg-[var(--bg-primary)]/90 backdrop-blur-2xl` for a deeply frosted background and includes inline sub-components:

- `GradeBadge` — letter grades (A-F) rendered as colored badge chips with semi-transparent backgrounds (`bg-green-500/20 text-green-400 border-green-500/30`)
- `ScoreRow` — horizontal score bars with animated width (`transition-all duration-500`) colored by threshold

---

## 15. Animated Ping Status Indicator

**Component:** `app/components/chat/StatusBar.tsx`

The streaming status indicator in the chat sidebar uses a layered dot animation: a solid 8px accent-colored dot with an overlapping `animate-ping` ring at 40% opacity that expands and fades. The entire status label transitions in/out with Framer Motion (`y: 4 → 0` on enter, `y: 0 → -4` on exit, 200ms).

---

## 16. Abortable Request Controller

**File:** `app/page.tsx`

Added an `AbortController` (`abortRef`) to SSE streaming requests. If a new message is sent while a previous request is in flight, the old fetch can be aborted. The `AbortError` is caught silently in the error handler without showing the user an error message.

---

## 17. Resilient JSON Response Parsing

**Function:** `parseAgentResponse` in `app/page.tsx`

The PRD assumed structured SSE events. The implementation adds a two-pass parser for the LLM's text output:

1. First attempts to extract JSON from markdown code fences (`` ```json ... ``` ``)
2. Falls back to finding the outermost `{ ... }` braces and parsing that, validating the presence of `ranked_properties`

This handles cases where the LLM wraps its structured response in markdown formatting or includes surrounding prose.

---

## 18. Canvas Globe Animation (Unused)

**Component:** `app/components/ui/GlobeAnimation.tsx`

A fully implemented Canvas 2D globe with rotating continents, latitude/longitude grid lines, atmospheric radial gradient (purple tones), and pulsing city dots in purple, green, amber, and blue. Includes z-sorting for continent visibility and a rim-light stroke effect. This component was built as an alternative landing background but ultimately replaced by `CityScene`. It remains in the codebase but is not imported anywhere.

---

## 19. Copper-Bronze Accent System

**File:** `app/globals.css`, used across all components

The PRD's visual language centered on ambient glow as the primary signal. The implementation layers in a copper-bronze accent color (`rgba(156, 114, 72, 0.85)`) with a soft variant (`rgba(156, 114, 72, 0.12)`) used for:

- Send button background and disabled state
- Spinner borders on loading indicators
- Radar chart stroke and fill
- Status bar ping dot
- Prompt chip hover glow (`hover:shadow-[0_0_20px_var(--accent-soft)]`)
- Selected property card ring (`shadow-[0_0_15px_var(--accent-soft)]`)

---

## 20. Adaptive Chat Input (Landing vs. Sidebar)

**Component:** `app/components/chat/ChatInput.tsx`

A single `ChatInput` component adapts its visual treatment based on an `isLanding` prop:

- **Landing mode:** Uses `liquid-glass p-4` container, `text-base` font size, larger button (`px-5 py-2.5`)
- **Sidebar mode:** Uses `glass p-3` container, `text-sm` font size, compact button (`px-4 py-2`)

The send button renders as an SVG paper-plane icon instead of text, styled with `hover:brightness-110` and `disabled:opacity-30`.

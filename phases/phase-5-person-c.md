# Phase 5 — Person C (Chat UI + UX + Transitions)

**Branch:** `phase-5/person-c`
**Role:** Replace the static gradient landing with a cinematic drone-pan Mapbox background. Build the immersive loading experience over the aerial view. Wire the drone-to-results camera transition. Integrate the listing popover trigger. Final responsive and transition polish.
**Time budget:** ~5-6 hours
**Depends on:** Phase 4 merged. Person B delivers `DroneLanding.tsx` (drone camera controller), `MapView` with `onMapReady` prop, and `ListingPopover.tsx`. Person A updates `lib/constants.ts`.

Read `AGENTS.md` at the project root before starting. Follow all coding conventions listed there.

---

## Pre-flight

```bash
git checkout main && git pull
git checkout -b phase-5/person-c
```

---

## Context: Current landing and loading state

- `app/page.tsx` renders a full-screen landing page with a radial gradient background, centered chat input, and prompt chips.
- On submit, the page transitions from `hasSubmitted: false` to `hasSubmitted: true`, showing the split view (sidebar + map).
- During loading, `ChatSidebar` shows skeleton cards and a `StatusBar` with streaming status.
- The map only mounts when `hasSubmitted` is true and results exist.

### What changes:

1. The landing background becomes a **live Mapbox map in drone mode** — the same map instance that will later show results.
2. The loading state becomes **immersive** — the drone pan continues while richer status descriptions overlay the map.
3. The transition from landing to results is a **continuous camera movement**, not a mount/unmount.

---

## Task 1: Replace landing gradient with drone-pan map

The key insight: render `MapView` on the landing page (before any query), start it in drone mode, and transition it to results mode after the agent finishes.

### Update `app/page.tsx`:

1. **Always mount MapView** — even before submission. Remove the conditional that hides the map before `hasSubmitted`.

2. **Track the map instance** via a ref:

```typescript
const mapRef = useRef<mapboxgl.Map | null>(null);
const droneCancelRef = useRef<(() => void) | null>(null);
```

3. **Start drone mode** when the map is ready (landing state):

```typescript
import { startDroneMode, stopDroneMode } from "@/app/components/map/DroneLanding";

const handleMapReady = useCallback((map: mapboxgl.Map) => {
  mapRef.current = map;

  if (!hasSubmitted) {
    droneCancelRef.current = startDroneMode(map);
  }
}, [hasSubmitted]);
```

4. **Pass `onMapReady` to MapView**:

```tsx
<MapView
  properties={agentResponse?.ranked_properties}
  selectedPropertyId={selectedPropertyId}
  onSelectProperty={handleSelectProperty}
  defaultAmenityOverlays={agentResponse?.default_amenity_overlays}
  visibleOverlays={visibleOverlays}
  selectedProperty={selectedProperty}
  onMapReady={handleMapReady}
/>
```

5. **Layer a gradient overlay** on top of the map during landing state:

```tsx
{!hasSubmitted && (
  <div className="pointer-events-none absolute inset-0 z-10">
    <div className="absolute inset-0 bg-gradient-to-t from-[rgba(255,248,235,0.95)] via-[rgba(255,248,235,0.5)] to-[rgba(255,248,235,0.15)]" />
  </div>
)}
```

6. **Position the branding and input above the gradient**:

```tsx
{!hasSubmitted && (
  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center">
    {/* Logo, tagline, ChatInput, PromptChips */}
  </div>
)}
```

### Layout structure (landing):

```
┌──────────────────────────────┐
│  MapView (drone mode, full)  │  ← z-0, always mounted
│  ┌────────────────────────┐  │
│  │ gradient overlay        │  │  ← z-10, pointer-events-none
│  │  ┌──────────────────┐  │  │
│  │  │ branding + input  │  │  │  ← z-20, interactive
│  │  └──────────────────┘  │  │
│  └────────────────────────┘  │
└──────────────────────────────┘
```

**Files touched:** `app/page.tsx`

---

## Task 2: Transition from drone landing to split view

When the user submits a query, the page transitions from landing to the processing/results state. The map should smoothly transition from drone mode to results view.

### On submit (in `handleSubmit`):

```typescript
const handleSubmit = async (message: string) => {
  // Cancel drone mode
  if (droneCancelRef.current) {
    droneCancelRef.current();
    droneCancelRef.current = null;
  }

  setHasSubmitted(true);
  setIsLoading(true);

  // ... existing message creation and streamChat logic ...
};
```

### When results arrive:

After `streamChat` returns results and the `agentResponse` is set, fly the camera to the results bounds:

```typescript
useEffect(() => {
  if (agentResponse && mapRef.current) {
    const bounds = new mapboxgl.LngLatBounds();
    agentResponse.ranked_properties.forEach((sp) => {
      bounds.extend([sp.property.lng, sp.property.lat]);
    });

    if (!bounds.isEmpty()) {
      stopDroneMode(mapRef.current, bounds);
    }
  }
}, [agentResponse]);
```

### Sidebar slide-in:

The sidebar should slide in from the left when `hasSubmitted` becomes true:

```tsx
<AnimatePresence>
  {hasSubmitted && (
    <motion.div
      initial={{ x: -400, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -400, opacity: 0 }}
      transition={{ type: "spring", damping: 25, stiffness: 200, delay: 0.1 }}
      className="relative z-20 h-full w-[400px] shrink-0 overflow-hidden"
    >
      <ChatSidebar
        messages={messages}
        isLoading={isLoading}
        currentStatus={currentStatus}
        onSubmit={handleSubmit}
        agentResponse={agentResponse}
        selectedPropertyId={selectedPropertyId}
        onSelectProperty={handleSelectProperty}
      />
    </motion.div>
  )}
</AnimatePresence>
```

The gradient overlay should also fade out when `hasSubmitted`:

```tsx
<AnimatePresence>
  {!hasSubmitted && (
    <motion.div
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6 }}
      className="pointer-events-none absolute inset-0 z-10"
    >
      <div className="absolute inset-0 bg-gradient-to-t from-[rgba(255,248,235,0.95)] via-[rgba(255,248,235,0.5)] to-[rgba(255,248,235,0.15)]" />
    </motion.div>
  )}
</AnimatePresence>
```

**Files touched:** `app/page.tsx`

---

## Task 3: Immersive loading state

During the 8-15 second agent processing, the map area continues the aerial pan (or slowly drifts if drone mode was cancelled). Overlay richer status descriptions.

### Keep a subtle drift during loading:

After cancelling drone mode on submit, optionally continue a very slow bearing drift so the map feels alive:

```typescript
// In handleSubmit, after cancelling drone mode
if (mapRef.current) {
  const map = mapRef.current;
  let bearing = map.getBearing();
  let drifting = true;

  const drift = () => {
    if (!drifting) return;
    bearing += 0.003;
    map.setBearing(bearing);
    requestAnimationFrame(drift);
  };
  drift();

  // Store the cleanup to stop it when results arrive
  droneCancelRef.current = () => { drifting = false; };
}
```

### Rich status descriptions:

Update `StatusBar.tsx` (or create a new `ImmersiveStatus` component) to show more descriptive text during the immersive loading:

Create a mapping of status to descriptive text in `app/components/chat/StatusBar.tsx`:

```typescript
const IMMERSIVE_LABELS: Record<string, string> = {
  searching_properties: "Searching the Irvine property market...",
  analyzing_streetscapes: "Analyzing streetscapes with computer vision...",
  checking_crime: "Checking neighborhood crime data...",
  checking_flood_zones: "Querying FEMA flood zone maps...",
  finding_amenities: "Discovering nearby amenities...",
  comparing_valuations: "Comparing property valuations...",
  generating_response: "Preparing your personalized results...",
};
```

### Vignette/blur pulse during loading:

Add a subtle visual effect over the map during loading that lifts when results arrive:

```tsx
<AnimatePresence>
  {isLoading && hasSubmitted && (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.8 } }}
      className="pointer-events-none absolute inset-0 z-10"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(255,248,235,0.4)_100%)]" />
    </motion.div>
  )}
</AnimatePresence>
```

**Files touched:** `app/page.tsx`, `app/components/chat/StatusBar.tsx`

---

## Task 4: Stagger content reveal on landing

The branding, tagline, chat input, and prompt chips should enter with staggered Framer Motion delays over the drone background.

### Wrap landing content in a `motion.div` with `staggerChildren`:

```tsx
{!hasSubmitted && (
  <motion.div
    initial="hidden"
    animate="visible"
    exit="exit"
    variants={{
      hidden: {},
      visible: { transition: { staggerChildren: 0.12, delayChildren: 0.3 } },
      exit: { transition: { staggerChildren: 0.05, staggerDirection: -1 } },
    }}
    className="absolute inset-0 z-20 flex flex-col items-center justify-center"
  >
    <motion.div variants={fadeUp}>
      {/* Logo */}
    </motion.div>
    <motion.div variants={fadeUp}>
      {/* Tagline */}
    </motion.div>
    <motion.div variants={fadeUp}>
      {/* ChatInput */}
    </motion.div>
    <motion.div variants={fadeUp}>
      {/* PromptChips */}
    </motion.div>
  </motion.div>
)}
```

Define the variants:

```typescript
const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } },
  exit: { opacity: 0, y: -10, transition: { duration: 0.25 } },
};
```

**Files touched:** `app/page.tsx`

---

## Task 5: Wire listing popover

Person B creates `ListingPopover.tsx` and adds `onViewListing` to `DetailPanel`. Wire it in `page.tsx`.

### Add state:

```typescript
const [listingProperty, setListingProperty] = useState<ScoredProperty | null>(null);
```

### Pass callback to DetailPanel:

```tsx
<DetailPanel
  property={selectedProperty}
  onClose={() => setSelectedPropertyId(null)}
  onToggleOverlay={handleToggleOverlay}
  activeOverlays={visibleOverlays}
  onViewListing={() => setListingProperty(selectedProperty)}
/>
```

### Render the popover:

```tsx
<ListingPopover
  property={listingProperty}
  onClose={() => setListingProperty(null)}
/>
```

**Files touched:** `app/page.tsx`

---

## Task 6: Final responsive and transition polish

### Mobile considerations:

On mobile (`< 768px`), the sidebar should overlay the map instead of splitting. The drone landing still works but with adjusted pitch.

```tsx
const isMobile = useMediaQuery("(max-width: 768px)");
```

For mobile, when `hasSubmitted`:
- The map fills the screen
- The sidebar slides up from the bottom as a sheet
- The detail panel slides up as a full-height sheet
- The listing popover is full-screen

Add a `useMediaQuery` hook if not already present:

```typescript
function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const mql = window.matchMedia(query);
    setMatches(mql.matches);
    const handler = (e: MediaQueryListEvent) => setMatches(e.matches);
    mql.addEventListener("change", handler);
    return () => mql.removeEventListener("change", handler);
  }, [query]);

  return matches;
}
```

### Transition timing:

Ensure the timing feels connected:
1. User submits (t=0)
2. Gradient fades out (t=0 to t=0.6s)
3. Sidebar slides in from left (t=0.1s to t=0.7s)
4. Map continues slow drift
5. Status bar appears in sidebar with immersive labels
6. Results arrive (t=8-15s): vignette lifts, camera flies to bounds, markers appear staggered

### Remove the old landing background:

Delete the radial gradient div that was previously the landing background. The map is the background now.

**Files touched:** `app/page.tsx`

---

## Task 7: Test the full cinematic flow

1. Run `pnpm dev`
2. **Landing**: verify the map fills the screen in drone mode — slow pan, steep pitch, dawn lighting, no labels, gradient overlay on top, branding/input centered
3. **Stagger**: verify logo -> tagline -> input -> chips enter with staggered delays
4. **Submit**: verify gradient fades, sidebar slides in, status bar shows immersive labels
5. **Loading**: verify the map slowly drifts during processing, vignette visible
6. **Results arrive**: verify vignette lifts, camera flies to results bounds, markers appear, sidebar shows result cards
7. **Detail panel**: click a property, verify it opens. Click "View Full Listing" — verify popover opens with all data
8. **Popover close**: click backdrop or X, verify animation
9. **Multi-turn**: type a follow-up, verify status bar reappears, new results update the map
10. **Mobile**: resize to < 768px, verify sidebar becomes a bottom sheet
11. **Responsive**: verify at common breakpoints (375px, 768px, 1024px, 1440px)
12. Run `pnpm build` — must succeed

---

## Completion checklist

- [ ] Landing page uses live Mapbox drone-pan as background (no static gradient)
- [ ] Gradient overlay + branding/input float above the drone map
- [ ] Staggered content reveal (logo, tagline, input, chips) with Framer Motion
- [ ] On submit: gradient fades, sidebar slides in, drone mode transitions to drift
- [ ] Immersive loading: map drifts, vignette overlay, rich status descriptions
- [ ] On results: vignette lifts, camera flies to bounds via `stopDroneMode()`
- [ ] Listing popover wired: "View Full Listing" in detail panel opens `ListingPopover`
- [ ] Mobile responsive: sidebar as bottom sheet, full-screen listing popover
- [ ] Transition timing feels connected and polished
- [ ] `pnpm build` succeeds
- [ ] Commit with: `feat(chat): cinematic drone landing, immersive loading, and listing popover integration`

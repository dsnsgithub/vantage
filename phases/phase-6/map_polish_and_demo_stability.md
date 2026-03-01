# Phase 6 — Person B (Map + Visualization)

**Branch:** `phase-6/person-b`
**Role:** Polish and stabilize the map/detail experience for the live demo. Focus on camera behavior, overlay cleanup, render stability, and final visual quality rather than new map features.
**Time budget:** ~4-5 hours
**Depends on:** Phase 5 map features already present in `app/components/map/MapView.tsx`, `app/components/map/MapOverlays.tsx`, `app/components/map/WalkingPaths.tsx`, and the detail components.

Read `AGENTS.md` at the project root before starting. Follow all coding conventions listed there.

---

## Pre-flight

```bash
git checkout main && git pull
git checkout -b phase-6/person-b
```

---

## Context: The map already does enough, now it needs to feel dependable

By Phase 5, the map already has the headline demo features:

- Mapbox Standard with dawn lighting
- 3D terrain and tilted perspective
- property markers and default amenity markers
- overlay toggles
- walking paths
- drone landing hooks
- listing popover support

Phase 6 is **not** the moment to add more visual layers. The work here is to make the current map feel stable, readable, and smooth in front of judges. Prioritize reliability over novelty.

Do not change shared files like `lib/constants.ts` or `lib/types.ts` from this branch. Keep the work inside Person B owned files.

---

## Task 1: Stabilize camera behavior in `MapView.tsx`

Automated camera motions now come from several directions:

- landing/drone mode
- initial results fly-in
- selected property focus
- user-driven pan/zoom interaction

These should not fight each other.

### Requirements

1. Define a clear priority order:
   - landing/drone mode
   - initial results fly-in
   - selected property focus
   - manual user interaction wins over all automated movement
2. If the user is actively dragging, zooming, or rotating the map, automated fly-to behavior should back off.
3. Clamp extreme pitch, zoom, and duration values so the camera never feels erratic.
4. Avoid repeated fly-to calls when the selected property has not actually changed.

### Implementation guidance

- Use refs to track:
  - whether the map is in a programmatic transition
  - whether the user has interacted recently
  - the last property or bounds already focused
- Prefer idempotent guards before calling `flyTo()` or `fitBounds()`.
- If needed, centralize camera commands into a small helper inside `app/components/map/`.

### Files touched

- `app/components/map/MapView.tsx`
- optional helper inside `app/components/map/`

### Suggested commit checkpoint

```bash
git add app/components/map
git commit -m "fix(map): stabilize camera and overlay cleanup"
```

---

## Task 2: Harden overlay cleanup and rerender behavior

Phase 4 and Phase 5 introduced enough overlay complexity that stale map artifacts are now a realistic demo risk.

### Problems to guard against

- stale amenity markers after rapid property switches
- stale crime or flood layers after toggling overlays off
- orphaned walking-path layers if async path rendering finishes late
- duplicate amenity labels after rerenders
- map style reload timing causing overlays to mount twice

### Implementation guidance

Tighten cleanup in:

- `app/components/map/MapView.tsx`
- `app/components/map/MapOverlays.tsx`
- `app/components/map/WalkingPaths.tsx`

Use run IDs, prefix tracking, or cancellation flags wherever async overlay rendering can complete out of order.

Any time the selected property or visible overlays change:

1. clear prior overlay markers
2. clear prior map layers/sources if they exist
3. invalidate in-flight async work from the previous render
4. render the latest state only

Be explicit about style-load timing. If a layer depends on a loaded style, make that dependency safe and repeatable.

---

## Task 3: Improve at-a-glance map legibility

The map should communicate the ranking immediately, without clutter.

### Goals

- keep the top property visually dominant
- make the selected property unmistakable
- reduce clutter in default amenity overlays
- keep terrain and dawn lighting readable beneath cream UI surfaces

### Implementation guidance

- Cap the count of default amenity overlays shown at once.
- If multiple properties surface the same amenity cluster, dedupe aggressively.
- Tune marker hierarchy so the #1 property still reads first even when another property is selected.
- Ensure selected-state styling is strong enough at a glance and not dependent on subtle motion alone.
- If overlay density gets noisy, prefer showing fewer, better-positioned labels rather than more data.

This is visual polish, not a theme rewrite. Stay inside the existing cream palette and shared styling direction.

---

## Task 4: Final polish for Person B owned detail surfaces

Use this phase to make the right-side detail surfaces reliable and presentation-ready.

### Files in scope

- `app/components/detail/DetailPanel.tsx`
- `app/components/detail/ListingPopover.tsx`
- any other Person B owned detail component already in use

### Polish targets

1. Long text should wrap or clamp cleanly.
2. Sparse property data should not break layout balance.
3. The "View Full Listing" flow should feel intentional, not tacked on.
4. The panel and popover should remain usable on both desktop and mobile-adjacent widths.

### Specific checks

- description overflow
- long addresses
- large prices and score values
- missing or thin amenity arrays
- popover close behavior
- background scroll lock and backdrop interaction

### Suggested commit checkpoint

```bash
git add app/components/detail
git commit -m "fix(detail): harden listing panel and popover states"
```

---

## Task 5: Add a map QA pass for demo stability

Do not treat the work as done after code review alone. Perform a manual QA pass targeted at the demo path.

### Required scenarios

1. No-token fallback renders a clear message instead of a broken panel.
2. Landing map initializes consistently.
3. First query transitions cleanly from landing to results.
4. Overlay toggles on the selected property clean up correctly.
5. Rapid switching between the top 3 properties leaves no stale markers or paths behind.
6. Opening and closing the listing popover repeatedly does not corrupt layout.
7. Mobile viewport remains usable.
8. Slow or delayed path rendering does not leave orphaned layers.

### Final polish checkpoint

If needed, take one last small commit just for visual legibility adjustments after QA:

```bash
git add app/components/map app/components/detail
git commit -m "feat(map): polish default overlay legibility"
```

---

## Testing

Before opening a PR, verify all of the following:

- `pnpm lint` passes
- `pnpm build` passes
- automated camera movement does not fight manual interaction
- overlays clean up after rapid switching
- walking paths do not linger after the selected property changes
- selected property state is obvious at a glance
- listing popover opens and closes repeatedly without layout regressions
- desktop and mobile remain usable

---

## Completion Checklist

- [ ] camera behavior has clear priority and guardrails
- [ ] user interaction wins over automated fly-to logic
- [ ] overlay cleanup is reliable under rapid rerendering
- [ ] async walking-path or overlay work cannot leave stale artifacts
- [ ] top property and selected property states are clearly legible
- [ ] detail panel and listing popover are stable with long or sparse content
- [ ] no shared contracts or shared constants were changed
- [ ] `pnpm lint` passes
- [ ] `pnpm build` passes
- [ ] branch contains multiple small commits rather than one large dump

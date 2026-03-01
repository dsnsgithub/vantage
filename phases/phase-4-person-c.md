# Phase 4 — Person C (Chat UI + UX)

**Branch:** `phase-4/person-c`
**Role:** Wire overlay toggle state management so the detail panel drives map overlays. Build rich loading skeletons for result cards and preference chips. Make the split view responsive for mobile. Add user-facing error handling. Polish transitions and interactions.
**Time budget:** ~5-6 hours
**Depends on:** Phase 3 merged (landing transition, result cards, detail panel, all working)

Read `AGENTS.md` at the project root before starting. Follow all coding conventions listed there.

---

## Pre-flight

```bash
git checkout main && git pull
git checkout -b phase-4/person-c
```

---

## Context: Current state of your files

- `app/page.tsx` (201 lines) — landing/split view with `handleSubmit`, `agentResponse` state. `onToggleOverlay` currently calls `console.log` (line 192-194). No `visibleOverlays` state.
- `app/components/chat/ChatSidebar.tsx` (87 lines) — single skeleton div on line 77 (`h-20 w-3/4 rounded-2xl`).
- `app/components/chat/chat-client.ts` (76 lines) — SSE client. Person A will update `streamChat` to accept an optional `previousResponse` param. You need to pass `agentResponse` from `page.tsx` state.
- `app/components/chat/ResultCard.tsx` (90 lines) — no hover lift effect yet.
- `app/components/chat/ChatInput.tsx` (69 lines), `ChatMessage.tsx` (28 lines), `StatusBar.tsx` (26 lines), `PromptChips.tsx` (24 lines), `PreferenceChips.tsx` (37 lines).

Person B is adding `visibleOverlays` and `selectedProperty` props to `MapView`. You wire the state.

---

## Task 1: Wire overlay toggle state in `page.tsx`

Replace the `console.log` placeholder with real state management. When the user clicks a dimension in the detail panel, toggle that overlay on the map.

### Add state:

```typescript
const [visibleOverlays, setVisibleOverlays] = useState<string[]>([]);
```

### Replace the `onToggleOverlay` handler:

```typescript
<DetailPanel
  property={selectedProperty}
  onClose={() => {
    setSelectedPropertyId(null);
    setVisibleOverlays([]);
  }}
  onToggleOverlay={(dimension) => {
    setVisibleOverlays((prev) =>
      prev.includes(dimension)
        ? prev.filter((d) => d !== dimension)
        : [...prev, dimension]
    );
  }}
/>
```

### Pass overlay state to MapView:

```typescript
<MapView
  properties={agentResponse?.ranked_properties}
  selectedPropertyId={selectedPropertyId}
  onSelectProperty={setSelectedPropertyId}
  defaultAmenityOverlays={agentResponse?.default_amenity_overlays ?? []}
  visibleOverlays={visibleOverlays}
  selectedProperty={selectedProperty}
/>
```

### Clear overlays when property selection changes:

When a new property is selected, reset the overlay state so stale layers from the previous property don't linger:

```typescript
const handleSelectProperty = (id: string) => {
  setSelectedPropertyId(id);
  setVisibleOverlays([]);
};
```

Use `handleSelectProperty` everywhere `setSelectedPropertyId` is called directly (the sidebar's `onSelectProperty`, the map's `onSelectProperty`, and the `onResult` callback).

**Files touched:** `app/page.tsx`

---

## Task 2: Pass previous response for multi-turn conversation

Person A is updating `streamChat` to accept an optional third parameter `previousResponse`. Update the `handleSubmit` function in `page.tsx` to pass it:

```typescript
await streamChat(
  nextMessages.map(({ role, content }) => ({ role, content })),
  {
    onStatus: (status) => { setCurrentStatus(status); },
    onResult: (data) => {
      setAgentResponse(data);
      setSelectedPropertyId(data.ranked_properties[0]?.property.id ?? null);
      setVisibleOverlays([]);
      setMessages((existing) => [
        ...existing,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: data.reasoning,
          agent_response: data,
          timestamp: Date.now(),
        },
      ]);
      setIsLoading(false);
      setCurrentStatus(null);
    },
    onText: (content) => {
      setMessages((existing) => [
        ...existing,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content,
          timestamp: Date.now(),
        },
      ]);
      setIsLoading(false);
      setCurrentStatus(null);
    },
    onError: (messageText) => {
      setMessages((existing) => [
        ...existing,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: messageText,
          timestamp: Date.now(),
        },
      ]);
      setIsLoading(false);
      setCurrentStatus(null);
    },
  },
  agentResponse,  // Pass previous response for multi-turn context
);
```

**Files touched:** `app/page.tsx`

---

## Task 3: Build rich loading skeletons

Replace the single shimmer div in `ChatSidebar.tsx` with realistic skeleton placeholders that match the result card and preference chip shapes.

### Create `app/components/chat/LoadingSkeleton.tsx`:

```tsx
"use client";

export function ResultCardSkeleton() {
  return (
    <div className="glass skeleton w-full rounded-xl px-4 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-full bg-[rgba(119,100,71,0.12)]" />
          <div className="h-4 w-36 rounded bg-[rgba(119,100,71,0.1)]" />
        </div>
        <div className="h-4 w-20 rounded bg-[rgba(119,100,71,0.1)]" />
      </div>
      <div className="mt-2 flex gap-2">
        <div className="h-3 w-14 rounded bg-[rgba(119,100,71,0.08)]" />
        <div className="h-3 w-16 rounded bg-[rgba(119,100,71,0.08)]" />
        <div className="h-3 w-20 rounded bg-[rgba(119,100,71,0.08)]" />
      </div>
      <div className="mt-2.5 h-1.5 w-full rounded-full bg-[rgba(119,100,71,0.08)]" />
      <div className="mt-2.5 h-3 w-full rounded bg-[rgba(119,100,71,0.06)]" />
      <div className="mt-1.5 h-3 w-3/4 rounded bg-[rgba(119,100,71,0.06)]" />
    </div>
  );
}

export function PreferenceChipsSkeleton() {
  return (
    <div className="flex flex-wrap gap-2">
      {[80, 96, 72].map((width, i) => (
        <div
          key={i}
          className="skeleton h-7 rounded-full bg-[rgba(119,100,71,0.08)]"
          style={{ width: `${width}px` }}
        />
      ))}
    </div>
  );
}

export function ResultsSkeleton() {
  return (
    <div className="space-y-4">
      <PreferenceChipsSkeleton />
      <div className="space-y-2">
        <ResultCardSkeleton />
        <ResultCardSkeleton />
        <ResultCardSkeleton />
        <ResultCardSkeleton />
        <ResultCardSkeleton />
      </div>
    </div>
  );
}
```

### Update `ChatSidebar.tsx`:

Replace the single skeleton div with the new component:

```tsx
import { ResultsSkeleton } from "@/app/components/chat/LoadingSkeleton";

// Replace line 76-78:
// {isLoading ? (
//   <div className="glass skeleton mt-4 h-20 w-3/4 rounded-2xl rounded-bl-sm" />
// ) : null}

// With:
{isLoading && !hasResults ? (
  <div className="mt-4">
    <ResultsSkeleton />
  </div>
) : null}
```

The skeleton only shows when loading and there are no results yet (first query). During follow-up queries the existing results stay visible while loading.

**Files touched:** `app/components/chat/LoadingSkeleton.tsx` (new), `app/components/chat/ChatSidebar.tsx`

---

## Task 4: Add user-facing error feedback

Currently `page.tsx` lines 99-103 catch errors but only log them. Add a visible error message.

### Add error state:

```typescript
const [errorMessage, setErrorMessage] = useState<string | null>(null);
```

### Update the catch block in `handleSubmit`:

```typescript
} catch (error) {
  console.error("[chat] Stream error:", error);
  setErrorMessage("Something went wrong. Please try again.");
  setIsLoading(false);
  setCurrentStatus(null);
}
```

### Clear error on new submission:

At the start of `handleSubmit`:

```typescript
setErrorMessage(null);
```

### Render an inline error banner in the split view, above the status bar area:

```tsx
{errorMessage ? (
  <div className="absolute left-1/2 top-8 z-10 -translate-x-1/2">
    <div className="flex items-center gap-2 rounded-full border border-[rgba(185,114,91,0.3)] bg-[rgba(255,248,235,0.95)] px-4 py-2 text-sm text-[rgba(185,114,91,1)] shadow-lg backdrop-blur-md">
      <span>{errorMessage}</span>
      <button
        onClick={() => setErrorMessage(null)}
        className="ml-1 rounded-full p-0.5 transition-colors hover:bg-[rgba(185,114,91,0.12)]"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>
  </div>
) : null}
```

Place this in the map area, after the map div but before the status bar conditional.

**Files touched:** `app/page.tsx`

---

## Task 5: Add result card hover effects

Add a subtle lift and glow intensification when hovering result cards, matching the PRD spec: "Property card hover: subtle lift + glow intensification."

### Update `app/components/chat/ResultCard.tsx`:

Add `transition-transform` and a hover translate:

```tsx
// Update the button className — replace the existing non-selected style:
// FROM:
"border-[rgba(119,100,71,0.1)] bg-[rgba(255,248,235,0.5)] hover:bg-[rgba(255,248,235,0.8)] hover:shadow-[0_8px_24px_rgba(120,96,63,0.08)]"

// TO:
"border-[rgba(119,100,71,0.1)] bg-[rgba(255,248,235,0.5)] hover:-translate-y-0.5 hover:bg-[rgba(255,248,235,0.8)] hover:shadow-[0_8px_24px_rgba(120,96,63,0.1)]"
```

Also add `transition-all duration-200` to the outer button if not already present to ensure the translate and shadow animate smoothly.

**Files touched:** `app/components/chat/ResultCard.tsx`

---

## Task 6: Make the split view responsive

Add responsive breakpoints so the layout works on mobile screens. On narrow viewports, the sidebar should collapse to a bottom sheet and the map takes full width.

### Update the split view in `page.tsx`:

```tsx
{/* Split view — responsive */}
<motion.main
  key="split"
  initial={{ opacity: 0 }}
  animate={{ opacity: 1 }}
  exit={{ opacity: 0 }}
  transition={{ duration: 0.45 }}
  className="flex h-screen flex-col md:flex-row"
>
  {/* Sidebar — full width on mobile, fixed on desktop */}
  <motion.div
    initial={{ x: -32, opacity: 0 }}
    animate={{ x: 0, opacity: 1 }}
    transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    className="h-[45vh] min-h-[280px] border-b border-[rgba(119,100,71,0.14)] md:h-full md:min-w-[400px] md:w-[400px] md:border-b-0 md:border-r"
  >
    <ChatSidebar ... />
  </motion.div>

  {/* Map — takes remaining space */}
  <motion.div
    initial={{ opacity: 0, scale: 0.985 }}
    animate={{ opacity: 1, scale: 1 }}
    transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
    className="relative flex-1 p-2 md:p-4 md:pr-6"
  >
    <div className="h-full overflow-hidden rounded-[20px] shadow-[0_30px_80px_rgba(110,84,56,0.12)] md:rounded-[32px]">
      <MapView ... />
    </div>
    ...
  </motion.div>

  {/* Detail panel — full screen overlay on mobile */}
  <DetailPanel ... />
</motion.main>
```

### Update `DetailPanel.tsx` for mobile:

Person B owns the detail panel, but you can coordinate with them. The panel should take full width on mobile:

If you need to adjust the page-level wrapper, add a class on mobile:

```tsx
{/* In page.tsx, wrap DetailPanel with responsive positioning */}
<div className="fixed inset-0 z-20 md:relative md:inset-auto md:z-auto">
  <DetailPanel ... />
</div>
```

Alternatively, ask Person B to add responsive width to the panel:
- Desktop: `w-[420px]`
- Mobile: `w-full`

Using: `className="... w-full md:w-[420px] ..."`

### Update the landing page for mobile:

The landing already uses responsive-friendly classes (`max-w-4xl`, `px-6`), but tighten the title size:

```tsx
<h1 className="max-w-4xl text-4xl font-semibold tracking-[-0.06em] text-[var(--text-primary)] sm:text-5xl md:text-7xl">
```

**Files touched:** `app/page.tsx`

---

## Task 7: Polish sidebar scroll behavior and transitions

### Smooth scroll pinning:

When new results load, the sidebar should scroll to the top of the results (not the bottom of the chat). Update `ChatSidebar.tsx`:

```typescript
const topRef = useRef<HTMLDivElement>(null);
const bottomRef = useRef<HTMLDivElement>(null);

useEffect(() => {
  if (agentResponse) {
    topRef.current?.scrollIntoView({ behavior: "smooth" });
  } else {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }
}, [agentResponse]);

useEffect(() => {
  bottomRef.current?.scrollIntoView({ behavior: "smooth" });
}, [messages.length]);
```

Place `<div ref={topRef} />` at the start of the scrollable area (before result cards) and keep `<div ref={bottomRef} />` at the end.

### Active overlay indicator in the detail panel:

Person B's detail panel score bars already respond to clicks. Consider adding a visual indicator to `page.tsx` to show which overlays are active. This could be a small dot or highlight on the active dimension bars.

Pass `visibleOverlays` down through the detail panel so score bars can show an active state:

```typescript
<DetailPanel
  property={selectedProperty}
  onClose={() => {
    setSelectedPropertyId(null);
    setVisibleOverlays([]);
  }}
  onToggleOverlay={(dimension) => {
    setVisibleOverlays((prev) =>
      prev.includes(dimension)
        ? prev.filter((d) => d !== dimension)
        : [...prev, dimension]
    );
  }}
  activeOverlays={visibleOverlays}  // Person B to add this prop
/>
```

Coordinate with Person B to add an `activeOverlays?: string[]` prop to `DetailPanelProps`. When a dimension is in `activeOverlays`, its score bar should have a stronger background: `bg-[rgba(119,100,71,0.12)]` instead of transparent.

**Files touched:** `app/components/chat/ChatSidebar.tsx`, `app/page.tsx`

---

## Task 8: Test the full polished flow

1. Run `pnpm dev`
2. **Landing page**: title scales responsively on mobile/desktop, prompt chips wrap correctly
3. **First query**: rich loading skeletons appear (5 card placeholders + 3 chip placeholders), then fade to real results
4. **Error handling**: temporarily break the API (e.g. stop the dev server, send a bad request) — verify the inline error banner appears with dismiss button
5. **Result card hover**: hover a card — verify subtle lift (-translate-y-0.5) and shadow intensification
6. **Overlay toggling**: click a property → open detail panel → click Safety score → crime zones appear on map → click Safety again → zones disappear
7. **Multi-turn**: type a follow-up like "show me quieter options" → results update (if Person A's branch is also merged) or text response appears
8. **Responsive**: resize browser to < 768px width → sidebar should stack above the map, detail panel should cover full width
9. **Scroll behavior**: on new results, sidebar scrolls to top of results. On new chat message, scrolls to bottom.
10. Run `pnpm build` — must succeed

---

## Completion checklist

- [ ] `visibleOverlays` state wired in `page.tsx` — overlay toggling from detail panel drives map layers
- [ ] `agentResponse` passed to `streamChat` for multi-turn context
- [ ] `LoadingSkeleton.tsx` — `ResultCardSkeleton`, `PreferenceChipsSkeleton`, `ResultsSkeleton` components
- [ ] `ChatSidebar.tsx` uses rich skeletons instead of single shimmer div
- [ ] `page.tsx` shows inline error banner on stream failure, dismissible
- [ ] `ResultCard.tsx` has hover lift + glow intensification
- [ ] Split view responsive: sidebar stacks on mobile (< 768px), map takes full width
- [ ] Landing page title responsive (text-4xl → text-7xl)
- [ ] Sidebar scroll pinning: scroll to top on new results, bottom on new messages
- [ ] `visibleOverlays` cleared when property selection changes or detail panel closes
- [ ] All files under 300 lines
- [ ] `pnpm build` succeeds
- [ ] Commit with: `feat(chat): add loading skeletons, responsive layout, overlay wiring, and polish`
